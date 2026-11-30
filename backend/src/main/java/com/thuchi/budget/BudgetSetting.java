package com.thuchi.budget;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** The single budget row (id = 1) created by the schema migration. */
@Entity
@Table(name = "budget_setting")
public class BudgetSetting {

	static final long SINGLETON_ID = 1L;

	@Id
	private Long id = SINGLETON_ID;

	private Long dailyLimit;

	private Long monthlyLimit;

	public Long getId() {
		return id;
	}

	public Long getDailyLimit() {
		return dailyLimit;
	}

	public void setDailyLimit(Long dailyLimit) {
		this.dailyLimit = dailyLimit;
	}

	public Long getMonthlyLimit() {
		return monthlyLimit;
	}

	public void setMonthlyLimit(Long monthlyLimit) {
		this.monthlyLimit = monthlyLimit;
	}

}
