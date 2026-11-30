package com.thuchi.budget;

/**
 * Budget status rules: NORMAL below 80% of the limit, WARNING from 80% up to and including 100%, OVER above 100%.
 * Integer arithmetic only, so there is no rounding at the boundaries.
 */
public final class BudgetMath {

	private BudgetMath() {
	}

	/** Returns {@code null} when there is no limit to compare against. */
	public static BudgetStatus status(long spent, Long limit) {
		if (limit == null) {
			return null;
		}
		if (spent * 5 < limit * 4) {
			return BudgetStatus.NORMAL;
		}
		if (spent <= limit) {
			return BudgetStatus.WARNING;
		}
		return BudgetStatus.OVER;
	}

}
