package com.thuchi.budget;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

/** Daily and monthly spending limits; {@code null} means no limit. */
public record BudgetDto(
		@Min(value = 1, message = "Ngân sách phải lớn hơn 0") @Max(value = 1_000_000_000_000L,
				message = "Ngân sách tối đa 1.000.000.000.000đ") Long dailyLimit,
		@Min(value = 1, message = "Ngân sách phải lớn hơn 0") @Max(value = 1_000_000_000_000L,
				message = "Ngân sách tối đa 1.000.000.000.000đ") Long monthlyLimit) {

	static BudgetDto from(BudgetSetting setting) {
		return new BudgetDto(setting.getDailyLimit(), setting.getMonthlyLimit());
	}

}
