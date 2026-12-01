package com.thuchi.budget;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

/**
 * The daily spending limit; {@code null} means no limit. There is no monthly setting: a month may spend its opening
 * balance plus its income, which the summary computes from the transactions.
 */
public record BudgetDto(
		@Min(value = 1, message = "Ngân sách phải lớn hơn 0") @Max(value = 1_000_000_000_000L,
				message = "Ngân sách tối đa 1.000.000.000.000đ") Long dailyLimit) {

	static BudgetDto from(BudgetSetting setting) {
		return new BudgetDto(setting.getDailyLimit());
	}

}
