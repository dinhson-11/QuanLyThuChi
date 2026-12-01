package com.thuchi.summary;

import java.time.LocalDate;
import java.util.List;

/**
 * {@code openingBalance} is the money left before the period starts (all income minus all expenses before
 * {@code from}); {@code balance} is the money left at its end: opening balance + income - expense.
 */
public record SummaryDto(Period period, LocalDate from, LocalDate to, long openingBalance, long totalIncome,
		long totalExpense, long balance, BudgetStatusDto budget, List<CategoryAmountDto> expenseByCategory,
		List<CategoryAmountDto> incomeByCategory, List<PeriodRowDto> rows) {

}
