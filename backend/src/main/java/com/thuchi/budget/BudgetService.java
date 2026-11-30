package com.thuchi.budget;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class BudgetService {

	private final BudgetSettingRepository repository;

	BudgetService(BudgetSettingRepository repository) {
		this.repository = repository;
	}

	@Transactional(readOnly = true)
	public BudgetDto get() {
		return BudgetDto.from(load());
	}

	public BudgetDto update(BudgetDto dto) {
		BudgetSetting setting = load();
		setting.setDailyLimit(dto.dailyLimit());
		setting.setMonthlyLimit(dto.monthlyLimit());
		return BudgetDto.from(repository.save(setting));
	}

	private BudgetSetting load() {
		return repository.findById(BudgetSetting.SINGLETON_ID).orElseGet(BudgetSetting::new);
	}

}
