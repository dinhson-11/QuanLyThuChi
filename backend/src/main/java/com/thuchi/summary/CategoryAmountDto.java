package com.thuchi.summary;

import com.thuchi.budget.BudgetStatus;

/** {@code monthlyLimit} and {@code status} are set only for a month summary of a category that has a limit. */
public record CategoryAmountDto(long categoryId, String name, String icon, long amount, int percent, Long monthlyLimit,
		BudgetStatus status) {

}
