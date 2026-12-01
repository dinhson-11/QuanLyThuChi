package com.thuchi.budget;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import com.thuchi.category.Category;
import com.thuchi.category.CategoryService;

@SpringBootTest
@Transactional
class BudgetWarningServiceTest {

	private static final LocalDate DAY = LocalDate.of(2026, 11, 30);

	private static final LocalDate NOVEMBER_FIRST = LocalDate.of(2026, 11, 1);

	@Autowired
	BudgetWarningService service;

	@Autowired
	BudgetService budgetService;

	@Autowired
	CategoryService categoryService;

	@Autowired
	JdbcTemplate jdbc;

	@Test
	void moneyLeftMeansNoWarnings() {
		Category food = expense("Ăn uống");
		spend(income("Lương"), 10_000_000, NOVEMBER_FIRST);
		spend(food, 9_999_999, DAY);

		assertThat(service.warningsFor(DAY, food)).isEmpty();
	}

	@Test
	void incomeChangeOnlyReportsTheMonth() {
		Category food = expense("Ăn uống");
		budgetService.update(new BudgetDto(1L));
		setCategoryLimit(food, 1L);
		spend(food, 500_000, DAY);

		assertThat(service.warningsFor(DAY, income("Lương"))).extracting(BudgetWarning::kind)
				.containsExactly("MONTHLY");
	}

	@Test
	void warningLevelIsNotReported() {
		Category food = expense("Ăn uống");
		budgetService.update(new BudgetDto(200_000L));
		spend(income("Lương"), 10_000_000, NOVEMBER_FIRST);
		spend(food, 160_000, DAY);

		assertThat(service.warningsFor(DAY, food)).isEmpty();

		spend(food, 40_000, DAY);

		assertThat(service.warningsFor(DAY, food)).isEmpty();
	}

	@Test
	void allThreeKindsInDailyMonthlyCategoryOrder() {
		Category food = expense("Ăn uống");
		budgetService.update(new BudgetDto(100_000L));
		setCategoryLimit(food, 300_000L);
		spend(income("Lương"), 500_000, NOVEMBER_FIRST);
		spend(food, 400_000, DAY);
		spend(expense("Đi lại"), 300_000, LocalDate.of(2026, 11, 2));

		List<BudgetWarning> warnings = service.warningsFor(DAY, food);

		assertThat(warnings).containsExactly(
				new BudgetWarning("DAILY", 100_000, 400_000, 300_000, "Đã vượt ngân sách ngày 30/11 thêm 300.000đ"),
				new BudgetWarning("MONTHLY", 500_000, 700_000, 200_000, "Đã tiêu vượt số dư tháng 11 thêm 200.000đ"),
				new BudgetWarning("CATEGORY", 300_000, 400_000, 100_000,
						"Chủ đề Ăn uống đã vượt hạn mức tháng 11 thêm 100.000đ"));
	}

	@Test
	void monthlyCountsTheOpeningBalance() {
		Category food = expense("Ăn uống");
		// October leaves 600.000; November adds 200.000, so November may spend 800.000
		spend(income("Lương"), 1_000_000, LocalDate.of(2026, 10, 15));
		spend(food, 400_000, LocalDate.of(2026, 10, 20));
		spend(income("Thưởng"), 200_000, LocalDate.of(2026, 11, 5));
		spend(food, 800_000, DAY);

		assertThat(service.warningsFor(DAY, food)).isEmpty();

		spend(food, 1, DAY);

		assertThat(service.warningsFor(DAY, food)).containsExactly(
				new BudgetWarning("MONTHLY", 800_000, 800_001, 1, "Đã tiêu vượt số dư tháng 11 thêm 1đ"));
	}

	@Test
	void laterMonthsDoNotCount() {
		Category food = expense("Ăn uống");
		spend(income("Lương"), 1_000_000, NOVEMBER_FIRST);
		spend(food, 5_000_000, LocalDate.of(2026, 12, 1));
		spend(food, 900_000, DAY);

		assertThat(service.warningsFor(DAY, food)).isEmpty();
	}

	@Test
	void categoryLimitCountsOnlyThatCategory() {
		Category food = expense("Ăn uống");
		setCategoryLimit(food, 100_000L);
		spend(income("Lương"), 100_000_000, NOVEMBER_FIRST);
		spend(expense("Đi lại"), 900_000, DAY);
		spend(food, 100_000, DAY);

		assertThat(service.warningsFor(DAY, food)).isEmpty();
	}

	@Test
	void categoryWithoutLimitDoesNotWarn() {
		Category food = expense("Ăn uống");
		spend(income("Lương"), 100_000_000, NOVEMBER_FIRST);
		spend(food, 9_000_000, DAY);

		assertThat(service.warningsFor(DAY, food)).isEmpty();
	}

	@Test
	void messagePadsDayButNotMonth() {
		Category food = expense("Ăn uống");
		LocalDate february = LocalDate.of(2026, 2, 5);
		budgetService.update(new BudgetDto(10_000L));
		spend(food, 11_000, february);

		assertThat(service.warningsFor(february, food)).extracting(BudgetWarning::message).containsExactly(
				"Đã vượt ngân sách ngày 05/02 thêm 1.000đ", "Đã tiêu vượt số dư tháng 2 thêm 11.000đ");
	}

	private Category expense(String name) {
		return category(name, "EXPENSE");
	}

	private Category income(String name) {
		return category(name, "INCOME");
	}

	private Category category(String name, String type) {
		long id = jdbc.queryForObject("select id from categories where name = ? and category_type = ?", Long.class,
				name, type);
		return categoryService.get(id);
	}

	private void setCategoryLimit(Category category, Long limit) {
		category.setMonthlyLimit(limit);
	}

	private void spend(Category category, long amount, LocalDate date) {
		OffsetDateTime now = OffsetDateTime.parse("2026-11-01T00:00:00Z");
		jdbc.update("""
				insert into transactions (amount, category_id, entry_date, created_at, updated_at)
				values (?, ?, ?, ?, ?)""", amount, category.getId(), date, now, now);
	}

}
