package com.thuchi.budget;

/** A budget that is over its limit. {@code kind} is {@code DAILY}, {@code MONTHLY} or {@code CATEGORY}. */
public record BudgetWarning(String kind, long limit, long spent, long overBy, String message) {
}
