package com.thuchi.transaction;

import java.time.Instant;
import java.time.LocalDate;

import com.thuchi.category.Category;
import com.thuchi.category.CategoryType;

public record TransactionDto(long id, long amount, long categoryId, String categoryName, String categoryIcon,
		CategoryType type, LocalDate date, String description, Instant createdAt) {

	static TransactionDto from(Transaction transaction) {
		Category category = transaction.getCategory();
		return new TransactionDto(transaction.getId(), transaction.getAmount(), category.getId(), category.getName(),
				category.getIcon(), category.getType(), transaction.getEntryDate(), transaction.getDescription(),
				transaction.getCreatedAt());
	}

}
