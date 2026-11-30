package com.thuchi.transaction;

import java.util.List;

import com.thuchi.budget.BudgetWarning;

/** Outcome of a create, update or delete; {@code transaction} is {@code null} after a delete. */
public record SaveResult(TransactionDto transaction, List<BudgetWarning> warnings) {
}
