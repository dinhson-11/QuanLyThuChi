package com.thuchi.category;

public record CategoryDto(long id, String name, String icon, CategoryType type, int sortOrder, boolean hidden,
		Long monthlyLimit, long transactionCount) {

	static CategoryDto from(Category category, long transactionCount) {
		return new CategoryDto(category.getId(), category.getName(), category.getIcon(), category.getType(),
				category.getSortOrder(), category.isHidden(), category.getMonthlyLimit(), transactionCount);
	}

}
