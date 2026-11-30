package com.thuchi.category;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.thuchi.common.BadRequestException;
import com.thuchi.common.ConflictException;
import com.thuchi.common.NotFoundException;

@Service
@Transactional
public class CategoryService {

	static final String DEFAULT_ICON = "📦";

	private final CategoryRepository repository;

	CategoryService(CategoryRepository repository) {
		this.repository = repository;
	}

	@Transactional(readOnly = true)
	public List<CategoryDto> list() {
		return repository.findAllByOrderByTypeAscSortOrderAsc().stream().map(this::toDto).toList();
	}

	@Transactional(readOnly = true)
	public Category get(long id) {
		return repository.findById(id).orElseThrow(() -> new NotFoundException("Không tìm thấy chủ đề"));
	}

	public CategoryDto create(CategoryRequest request) {
		String name = request.name().trim();
		validateLimit(request);
		if (repository.existsByTypeAndNameIgnoreCase(request.type(), name)) {
			throw nameTaken();
		}
		Category category = new Category();
		category.setSortOrder(repository.maxSortOrder(request.type()) + 1);
		apply(category, request, name);
		return toDto(repository.save(category));
	}

	public CategoryDto update(long id, CategoryRequest request) {
		Category category = get(id);
		String name = request.name().trim();
		boolean typeChanged = category.getType() != request.type();
		if (typeChanged && repository.countTransactions(id) > 0) {
			throw new BadRequestException("type", "Không thể đổi loại của chủ đề đã có khoản ghi");
		}
		validateLimit(request);
		if (repository.existsByTypeAndNameIgnoreCaseAndIdNot(request.type(), name, id)) {
			throw nameTaken();
		}
		if (typeChanged) {
			category.setSortOrder(repository.maxSortOrder(request.type()) + 1);
		}
		apply(category, request, name);
		return toDto(category);
	}

	public void delete(long id) {
		Category category = get(id);
		if (repository.countTransactions(id) > 0) {
			throw new ConflictException("Chủ đề đã có khoản ghi, chỉ có thể ẩn");
		}
		repository.delete(category);
	}

	private void validateLimit(CategoryRequest request) {
		if (request.type() == CategoryType.INCOME && request.monthlyLimit() != null) {
			throw new BadRequestException("monthlyLimit", "Chỉ chủ đề chi mới có hạn mức");
		}
	}

	private BadRequestException nameTaken() {
		return new BadRequestException("name", "Tên chủ đề đã tồn tại");
	}

	private void apply(Category category, CategoryRequest request, String name) {
		category.setName(name);
		category.setType(request.type());
		category.setIcon(request.icon() == null || request.icon().isBlank() ? DEFAULT_ICON : request.icon().trim());
		category.setHidden(request.hidden());
		category.setMonthlyLimit(request.monthlyLimit());
	}

	private CategoryDto toDto(Category category) {
		return CategoryDto.from(category, repository.countTransactions(category.getId()));
	}

}
