package com.thuchi.summary;

import java.time.LocalDate;
import java.util.List;

public record SummaryDto(Period period, LocalDate from, LocalDate to, long totalIncome, long totalExpense, long balance,
		BudgetStatusDto budget, List<CategoryAmountDto> expenseByCategory, List<CategoryAmountDto> incomeByCategory,
		List<PeriodRowDto> rows) {

}
