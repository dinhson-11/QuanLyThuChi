package com.thuchi.transaction;

import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.thuchi.budget.BudgetWarning;
import com.thuchi.budget.BudgetWarningService;
import com.thuchi.category.Category;
import com.thuchi.category.CategoryService;
import com.thuchi.category.CategoryType;
import com.thuchi.common.NotFoundException;

/**
 * Saving is never blocked by a budget. Warnings are computed after the change is applied; the sum queries flush
 * pending changes first, so they already include it.
 */
@Service
@Transactional
public class TransactionService {

	private final TransactionRepository repository;

	private final CategoryService categoryService;

	private final BudgetWarningService warningService;

	TransactionService(TransactionRepository repository, CategoryService categoryService,
			BudgetWarningService warningService) {
		this.repository = repository;
		this.categoryService = categoryService;
		this.warningService = warningService;
	}

	@Transactional(readOnly = true)
	public List<TransactionDto> list(LocalDate from, LocalDate to, Long categoryId) {
		return repository.findInRange(from, to, categoryId).stream().map(TransactionDto::from).toList();
	}

	public SaveResult create(TransactionRequest request) {
		Category category = categoryService.get(request.categoryId());
		Transaction transaction = new Transaction();
		Instant now = Instant.now();
		transaction.setCreatedAt(now);
		apply(transaction, request, category, now);
		repository.save(transaction);
		return new SaveResult(TransactionDto.from(transaction),
				warningService.warningsFor(transaction.getEntryDate(), category));
	}

	/**
	 * Warns about the transaction's new day and month. An income moved to another month has also left its old month,
	 * just as if it were deleted there, so that month's monthly budget is checked too.
	 */
	public SaveResult update(long id, TransactionRequest request) {
		Transaction transaction = find(id);
		LocalDate oldDate = transaction.getEntryDate();
		boolean wasIncome = transaction.getCategory().getType() == CategoryType.INCOME;
		Category category = categoryService.get(request.categoryId());
		apply(transaction, request, category, Instant.now());

		List<BudgetWarning> warnings = new ArrayList<>(
				warningService.warningsFor(transaction.getEntryDate(), category));
		if (wasIncome && !YearMonth.from(oldDate).equals(YearMonth.from(transaction.getEntryDate()))) {
			warnings.addAll(warningService.monthlyWarningsFor(oldDate));
		}
		return new SaveResult(TransactionDto.from(transaction), warnings);
	}

	public SaveResult delete(long id) {
		Transaction transaction = find(id);
		LocalDate date = transaction.getEntryDate();
		Category category = transaction.getCategory();
		repository.delete(transaction);
		return new SaveResult(null, warningService.warningsFor(date, category));
	}

	private Transaction find(long id) {
		return repository.findById(id).orElseThrow(() -> new NotFoundException("Không tìm thấy khoản ghi"));
	}

	private void apply(Transaction transaction, TransactionRequest request, Category category, Instant now) {
		transaction.setAmount(request.amount());
		transaction.setCategory(category);
		transaction.setEntryDate(request.date());
		transaction.setDescription(normalize(request.description()));
		transaction.setUpdatedAt(now);
	}

	private static String normalize(String description) {
		if (description == null) {
			return null;
		}
		String trimmed = description.strip();
		return trimmed.isEmpty() ? null : trimmed;
	}

}
