package com.thuchi.summary;

import com.thuchi.budget.BudgetStatus;

public record BudgetStatusDto(long limit, long spent, BudgetStatus status) {

}
