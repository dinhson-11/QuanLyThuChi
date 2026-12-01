package com.thuchi.summary;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.OffsetDateTime;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import com.thuchi.budget.BudgetDto;
import com.thuchi.budget.BudgetService;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class SummaryControllerTest {

	private static final String URL = "/api/v1/summary";

	private static final OffsetDateTime NOW = OffsetDateTime.parse("2026-11-01T00:00:00Z");

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcTemplate jdbc;

	@Autowired
	BudgetService budgetService;

	// ---- month ----

	@Test
	void monthTotals() throws Exception {
		seedNovember();

		month("2026-11-15")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.period").value("MONTH"))
				.andExpect(jsonPath("$.from").value("2026-11-01"))
				.andExpect(jsonPath("$.to").value("2026-11-30"))
				.andExpect(jsonPath("$.totalIncome").value(15_000_000))
				.andExpect(jsonPath("$.totalExpense").value(6_420_000))
				.andExpect(jsonPath("$.balance").value(8_580_000));
	}

	@Test
	void monthCategoryBreakdown() throws Exception {
		seedNovember();
		setCategoryLimit(expense("Ăn uống"), 2_000_000L);

		month("2026-11-15")
				.andExpect(jsonPath("$.expenseByCategory", hasSize(5)))
				.andExpect(jsonPath("$.expenseByCategory[0].categoryId").value(expense("Ăn uống")))
				.andExpect(jsonPath("$.expenseByCategory[0].name").value("Ăn uống"))
				.andExpect(jsonPath("$.expenseByCategory[0].icon").value("🍜"))
				.andExpect(jsonPath("$.expenseByCategory[0].amount").value(2_310_000))
				.andExpect(jsonPath("$.expenseByCategory[0].percent").value(36))
				.andExpect(jsonPath("$.expenseByCategory[0].monthlyLimit").value(2_000_000))
				.andExpect(jsonPath("$.expenseByCategory[0].status").value("OVER"))
				.andExpect(jsonPath("$.expenseByCategory[1].name").value("Nhà cửa"))
				.andExpect(jsonPath("$.expenseByCategory[1].percent").value(28))
				.andExpect(jsonPath("$.expenseByCategory[1].monthlyLimit").value(nullValue()))
				.andExpect(jsonPath("$.expenseByCategory[1].status").value(nullValue()))
				.andExpect(jsonPath("$.expenseByCategory[2].name").value("Mua sắm"))
				.andExpect(jsonPath("$.expenseByCategory[2].percent").value(18))
				.andExpect(jsonPath("$.expenseByCategory[3].name").value("Đi lại"))
				.andExpect(jsonPath("$.expenseByCategory[3].percent").value(10))
				.andExpect(jsonPath("$.expenseByCategory[4].name").value("Giải trí"))
				.andExpect(jsonPath("$.expenseByCategory[4].percent").value(8))
				.andExpect(jsonPath("$.incomeByCategory", hasSize(1)))
				.andExpect(jsonPath("$.incomeByCategory[0].name").value("Lương"))
				.andExpect(jsonPath("$.incomeByCategory[0].amount").value(15_000_000))
				.andExpect(jsonPath("$.incomeByCategory[0].percent").value(100))
				.andExpect(jsonPath("$.incomeByCategory[0].monthlyLimit").value(nullValue()))
				.andExpect(jsonPath("$.incomeByCategory[0].status").value(nullValue()));
	}

	@Test
	void categoryLimitStatusFollowsBudgetThresholds() throws Exception {
		seedNovember();
		setCategoryLimit(expense("Ăn uống"), 2_310_000L); // exactly 100% -> WARNING
		setCategoryLimit(expense("Nhà cửa"), 3_000_000L); // 60% -> NORMAL

		month("2026-11-15")
				.andExpect(jsonPath("$.expenseByCategory[0].status").value("WARNING"))
				.andExpect(jsonPath("$.expenseByCategory[1].status").value("NORMAL"))
				.andExpect(jsonPath("$.expenseByCategory[1].monthlyLimit").value(3_000_000));
	}

	@Test
	void monthOpeningAndClosingBalance() throws Exception {
		seedOctoberLeftover();
		seedNovember();

		month("2026-11-15")
				.andExpect(jsonPath("$.openingBalance").value(1_500_000))
				.andExpect(jsonPath("$.totalIncome").value(15_000_000))
				.andExpect(jsonPath("$.totalExpense").value(6_420_000))
				.andExpect(jsonPath("$.balance").value(10_080_000));
	}

	@Test
	void monthBudgetIsOpeningPlusIncome() throws Exception {
		seedOctoberLeftover();
		seedNovember();

		month("2026-11-15")
				.andExpect(jsonPath("$.budget.limit").value(16_500_000))
				.andExpect(jsonPath("$.budget.spent").value(6_420_000))
				.andExpect(jsonPath("$.budget.status").value("NORMAL"));
	}

	@Test
	void novemberLeftoverCarriesIntoDecember() throws Exception {
		insert(2_000_000, income("Lương"), "2026-11-10");
		insert(10_000_000, income("Lương"), "2026-12-05");

		month("2026-12-15")
				.andExpect(jsonPath("$.openingBalance").value(2_000_000))
				.andExpect(jsonPath("$.totalIncome").value(10_000_000))
				.andExpect(jsonPath("$.budget.limit").value(12_000_000))
				.andExpect(jsonPath("$.budget.spent").value(0))
				.andExpect(jsonPath("$.budget.status").value("NORMAL"))
				.andExpect(jsonPath("$.balance").value(12_000_000));
	}

	@Test
	void monthBudgetOverWhenSpendingExceedsOpeningPlusIncome() throws Exception {
		insert(1_000_000, income("Lương"), "2026-11-01");
		insert(1_200_000, expense("Ăn uống"), "2026-11-10");

		month("2026-11-15")
				.andExpect(jsonPath("$.budget.limit").value(1_000_000))
				.andExpect(jsonPath("$.budget.spent").value(1_200_000))
				.andExpect(jsonPath("$.budget.status").value("OVER"))
				.andExpect(jsonPath("$.balance").value(-200_000));
	}

	@Test
	void negativeOpeningMakesTheMonthOver() throws Exception {
		insert(300_000, expense("Ăn uống"), "2026-10-10");

		month("2026-11-15")
				.andExpect(jsonPath("$.openingBalance").value(-300_000))
				.andExpect(jsonPath("$.budget.limit").value(-300_000))
				.andExpect(jsonPath("$.budget.spent").value(0))
				.andExpect(jsonPath("$.budget.status").value("OVER"))
				.andExpect(jsonPath("$.balance").value(-300_000))
				.andExpect(jsonPath("$.rows", hasSize(0)));
	}

	@Test
	void emptyMonthStillShowsTheCarriedBudget() throws Exception {
		insert(3_000_000, income("Lương"), "2019-12-01");

		month("2020-01-15")
				.andExpect(jsonPath("$.openingBalance").value(3_000_000))
				.andExpect(jsonPath("$.budget.limit").value(3_000_000))
				.andExpect(jsonPath("$.budget.spent").value(0))
				.andExpect(jsonPath("$.budget.status").value("NORMAL"))
				.andExpect(jsonPath("$.balance").value(3_000_000));
	}

	@Test
	void monthRowsCarryTheRunningBalance() throws Exception {
		seedNovember();

		month("2026-11-15")
				.andExpect(jsonPath("$.rows[0].date").value("2026-11-28"))
				.andExpect(jsonPath("$.rows[0].balance").value(8_580_000))
				.andExpect(jsonPath("$.rows[1].date").value("2026-11-22"))
				.andExpect(jsonPath("$.rows[1].balance").value(9_730_000))
				.andExpect(jsonPath("$.rows[8].date").value("2026-11-01"))
				.andExpect(jsonPath("$.rows[8].balance").value(15_000_000));
	}

	@Test
	void monthRowsFlagOverDailyBudget() throws Exception {
		seedNovember();
		budgetService.update(new BudgetDto(1_000_000L, null));

		month("2026-11-15")
				.andExpect(jsonPath("$.rows", hasSize(9)))
				.andExpect(jsonPath("$.rows[0].date").value("2026-11-28"))
				.andExpect(jsonPath("$.rows[0].count").value(1))
				.andExpect(jsonPath("$.rows[0].expense").value(1_150_000))
				.andExpect(jsonPath("$.rows[0].income").value(0))
				.andExpect(jsonPath("$.rows[0].overBudget").value(true))
				.andExpect(jsonPath("$.rows[1].date").value("2026-11-22"))
				.andExpect(jsonPath("$.rows[1].overBudget").value(false))
				// exactly at the limit is not over
				.andExpect(jsonPath("$.rows[7].date").value("2026-11-03"))
				.andExpect(jsonPath("$.rows[7].expense").value(1_000_000))
				.andExpect(jsonPath("$.rows[7].overBudget").value(false))
				// income-only day
				.andExpect(jsonPath("$.rows[8].date").value("2026-11-01"))
				.andExpect(jsonPath("$.rows[8].expense").value(0))
				.andExpect(jsonPath("$.rows[8].income").value(15_000_000))
				.andExpect(jsonPath("$.rows[8].overBudget").value(false));
	}

	@Test
	void monthRowsNeverFlagWithoutDailyBudget() throws Exception {
		seedNovember();

		month("2026-11-15")
				.andExpect(jsonPath("$.rows[0].date").value("2026-11-28"))
				.andExpect(jsonPath("$.rows[0].overBudget").value(false));
	}

	@Test
	void rowsAggregateSeveralTransactionsOnOneDay() throws Exception {
		insert(300_000, expense("Ăn uống"), "2026-11-10");
		insert(200_000, expense("Đi lại"), "2026-11-10");
		insert(5_000_000, income("Thưởng"), "2026-11-10");

		month("2026-11-10")
				.andExpect(jsonPath("$.rows", hasSize(1)))
				.andExpect(jsonPath("$.rows[0].count").value(3))
				.andExpect(jsonPath("$.rows[0].expense").value(500_000))
				.andExpect(jsonPath("$.rows[0].income").value(5_000_000));
	}

	@Test
	void transactionsOutsideTheMonthAreIgnored() throws Exception {
		insert(111_000, expense("Ăn uống"), "2026-10-31");
		insert(222_000, expense("Ăn uống"), "2026-11-01");
		insert(333_000, expense("Ăn uống"), "2026-11-30");
		insert(444_000, expense("Ăn uống"), "2026-12-01");

		month("2026-11-15")
				.andExpect(jsonPath("$.totalExpense").value(555_000))
				.andExpect(jsonPath("$.rows", hasSize(2)))
				.andExpect(jsonPath("$.rows[0].date").value("2026-11-30"))
				.andExpect(jsonPath("$.rows[1].date").value("2026-11-01"));
	}

	// ---- category list rules ----

	@Test
	void equalAmountsOrderBySortOrderAndHiddenCategoriesAreIncluded() throws Exception {
		insert(100_000, expense("Giải trí"), "2026-11-10"); // sortOrder 5
		insert(100_000, expense("Đi lại"), "2026-11-10"); // sortOrder 2
		insert(100_000, expense("Học tập"), "2026-11-10"); // sortOrder 7, hidden below
		jdbc.update("update categories set hidden = true where id = ?", expense("Học tập"));

		month("2026-11-10")
				.andExpect(jsonPath("$.expenseByCategory", hasSize(3)))
				.andExpect(jsonPath("$.expenseByCategory[0].name").value("Đi lại"))
				.andExpect(jsonPath("$.expenseByCategory[1].name").value("Giải trí"))
				.andExpect(jsonPath("$.expenseByCategory[2].name").value("Học tập"))
				.andExpect(jsonPath("$.expenseByCategory[0].percent").value(33));
	}

	@Test
	void sameNameInBothTypesStaysSeparate() throws Exception {
		insert(300_000, expense("Khác"), "2026-11-10");
		insert(700_000, income("Khác"), "2026-11-10");

		month("2026-11-10")
				.andExpect(jsonPath("$.expenseByCategory", hasSize(1)))
				.andExpect(jsonPath("$.expenseByCategory[0].amount").value(300_000))
				.andExpect(jsonPath("$.expenseByCategory[0].percent").value(100))
				.andExpect(jsonPath("$.incomeByCategory", hasSize(1)))
				.andExpect(jsonPath("$.incomeByCategory[0].amount").value(700_000));
	}

	// ---- year ----

	@Test
	void yearRowsPerMonth() throws Exception {
		seedNovember();
		insert(250_000, expense("Ăn uống"), "2026-10-05");
		budgetService.update(new BudgetDto(1_000_000L, 6_000_000L));

		summary("YEAR", "2026-11-30")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.from").value("2026-01-01"))
				.andExpect(jsonPath("$.to").value("2026-12-31"))
				.andExpect(jsonPath("$.totalExpense").value(6_670_000))
				.andExpect(jsonPath("$.budget").value(nullValue()))
				.andExpect(jsonPath("$.rows", hasSize(2)))
				.andExpect(jsonPath("$.rows[0].date").value("2026-11-01"))
				.andExpect(jsonPath("$.rows[0].count").value(9))
				.andExpect(jsonPath("$.rows[0].expense").value(6_420_000))
				.andExpect(jsonPath("$.rows[0].income").value(15_000_000))
				.andExpect(jsonPath("$.rows[0].balance").value(8_330_000))
				.andExpect(jsonPath("$.rows[0].overBudget").value(false))
				.andExpect(jsonPath("$.rows[1].date").value("2026-10-01"))
				.andExpect(jsonPath("$.rows[1].count").value(1))
				.andExpect(jsonPath("$.rows[1].expense").value(250_000))
				.andExpect(jsonPath("$.rows[1].balance").value(-250_000))
				.andExpect(jsonPath("$.rows[1].overBudget").value(true));
	}

	@Test
	void yearOpeningIsTheBalanceBeforeJanuary() throws Exception {
		insert(5_000_000, income("Lương"), "2025-12-20");
		insert(1_000_000, expense("Ăn uống"), "2026-03-10");

		summary("YEAR", "2026-06-15")
				.andExpect(jsonPath("$.openingBalance").value(5_000_000))
				.andExpect(jsonPath("$.balance").value(4_000_000))
				.andExpect(jsonPath("$.rows[0].date").value("2026-03-01"))
				.andExpect(jsonPath("$.rows[0].balance").value(4_000_000))
				.andExpect(jsonPath("$.rows[0].overBudget").value(false));
	}

	@Test
	void yearRowFlagsAMonthEndingNegative() throws Exception {
		insert(9_000_000, expense("Nhà cửa"), "2026-03-10");

		summary("YEAR", "2026-06-15")
				.andExpect(jsonPath("$.rows", hasSize(1)))
				.andExpect(jsonPath("$.rows[0].balance").value(-9_000_000))
				.andExpect(jsonPath("$.rows[0].overBudget").value(true));
	}

	@Test
	void yearCategoriesHaveNoLimitOrStatus() throws Exception {
		seedNovember();
		setCategoryLimit(expense("Ăn uống"), 2_000_000L);

		summary("YEAR", "2026-11-30")
				.andExpect(jsonPath("$.expenseByCategory[0].name").value("Ăn uống"))
				.andExpect(jsonPath("$.expenseByCategory[0].monthlyLimit").value(nullValue()))
				.andExpect(jsonPath("$.expenseByCategory[0].status").value(nullValue()));
	}

	// ---- day ----

	@Test
	void dayHasNoRowsAndUsesDailyBudget() throws Exception {
		seedNovember();
		budgetService.update(new BudgetDto(1_000_000L, 6_000_000L));
		setCategoryLimit(expense("Mua sắm"), 500_000L);

		summary("DAY", "2026-11-28")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.period").value("DAY"))
				.andExpect(jsonPath("$.from").value("2026-11-28"))
				.andExpect(jsonPath("$.to").value("2026-11-28"))
				.andExpect(jsonPath("$.openingBalance").value(9_730_000))
				.andExpect(jsonPath("$.totalIncome").value(0))
				.andExpect(jsonPath("$.totalExpense").value(1_150_000))
				.andExpect(jsonPath("$.balance").value(8_580_000))
				.andExpect(jsonPath("$.budget.limit").value(1_000_000))
				.andExpect(jsonPath("$.budget.spent").value(1_150_000))
				.andExpect(jsonPath("$.budget.status").value("OVER"))
				.andExpect(jsonPath("$.rows").isArray())
				.andExpect(jsonPath("$.rows", hasSize(0)))
				.andExpect(jsonPath("$.expenseByCategory", hasSize(1)))
				.andExpect(jsonPath("$.expenseByCategory[0].percent").value(100))
				// category limits only apply to a month view
				.andExpect(jsonPath("$.expenseByCategory[0].monthlyLimit").value(nullValue()))
				.andExpect(jsonPath("$.expenseByCategory[0].status").value(nullValue()));
	}

	@Test
	void laterTransactionsAreNotInTheDayBalance() throws Exception {
		seedNovember();

		summary("DAY", "2026-11-22")
				.andExpect(jsonPath("$.openingBalance").value(10_250_000))
				.andExpect(jsonPath("$.totalExpense").value(520_000))
				.andExpect(jsonPath("$.balance").value(9_730_000));
	}

	@Test
	void dayBudgetIsNullWithoutDailyLimit() throws Exception {
		seedNovember();
		budgetService.update(new BudgetDto(null, 6_000_000L));

		summary("DAY", "2026-11-28").andExpect(jsonPath("$.budget").value(nullValue()));
	}

	// ---- edge cases ----

	@Test
	void emptyMonthHasZerosAndNoBudget() throws Exception {
		month("2020-01-15")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.from").value("2020-01-01"))
				.andExpect(jsonPath("$.to").value("2020-01-31"))
				.andExpect(jsonPath("$.openingBalance").value(0))
				.andExpect(jsonPath("$.totalIncome").value(0))
				.andExpect(jsonPath("$.totalExpense").value(0))
				.andExpect(jsonPath("$.balance").value(0))
				.andExpect(jsonPath("$.budget").value(nullValue()))
				.andExpect(jsonPath("$.expenseByCategory", hasSize(0)))
				.andExpect(jsonPath("$.incomeByCategory", hasSize(0)))
				.andExpect(jsonPath("$.rows", hasSize(0)));
	}

	@Test
	void hugeAmountsDoNotOverflow() throws Exception {
		insert(1_000_000_000_000L, expense("Nhà cửa"), "2026-11-10");
		insert(1_000_000_000_000L, expense("Nhà cửa"), "2026-11-10");
		insert(1_000_000_000_000L, income("Lương"), "2026-11-10");

		month("2026-11-10")
				.andExpect(jsonPath("$.totalExpense").value(2_000_000_000_000L))
				.andExpect(jsonPath("$.totalIncome").value(1_000_000_000_000L))
				.andExpect(jsonPath("$.balance").value(-1_000_000_000_000L))
				.andExpect(jsonPath("$.expenseByCategory[0].amount").value(2_000_000_000_000L))
				.andExpect(jsonPath("$.expenseByCategory[0].percent").value(100))
				.andExpect(jsonPath("$.rows[0].expense").value(2_000_000_000_000L));
	}

	// ---- invalid input ----

	@Test
	void unknownPeriodIsRejected() throws Exception {
		summary("WEEK", "2026-11-15")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("Dữ liệu không hợp lệ"))
				.andExpect(jsonPath("$.fieldErrors.period").value("Kỳ báo cáo phải là DAY, MONTH hoặc YEAR"));
	}

	@Test
	void unparseableDateIsRejected() throws Exception {
		summary("MONTH", "15/11/2026")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("Dữ liệu không hợp lệ"))
				.andExpect(jsonPath("$.fieldErrors.date").value("Ngày không hợp lệ"));
	}

	@Test
	void missingPeriodIsRejected() throws Exception {
		mvc.perform(get(URL).param("date", "2026-11-15"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.period").value("Thiếu kỳ báo cáo"));
	}

	@Test
	void missingDateIsRejected() throws Exception {
		mvc.perform(get(URL).param("period", "MONTH"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.date").value("Thiếu ngày"));
	}

	// ---- helpers ----

	private ResultActions month(String date) throws Exception {
		return summary("MONTH", date);
	}

	private ResultActions summary(String period, String date) throws Exception {
		return mvc.perform(get(URL).param("period", period).param("date", date));
	}

	/**
	 * November 2026: income Lương 15.000.000; expenses Ăn uống 2.310.000, Nhà cửa 1.800.000, Mua sắm 1.150.000 (28/11),
	 * Đi lại 640.000, Giải trí 520.000 = 6.420.000, spread over eight different days.
	 */
	private void seedNovember() {
		insert(15_000_000, income("Lương"), "2026-11-01");
		insert(1_000_000, expense("Ăn uống"), "2026-11-03");
		insert(900_000, expense("Nhà cửa"), "2026-11-05");
		insert(800_000, expense("Ăn uống"), "2026-11-10");
		insert(640_000, expense("Đi lại"), "2026-11-12");
		insert(510_000, expense("Ăn uống"), "2026-11-15");
		insert(900_000, expense("Nhà cửa"), "2026-11-20");
		insert(520_000, expense("Giải trí"), "2026-11-22");
		insert(1_150_000, expense("Mua sắm"), "2026-11-28");
	}

	/** October 2026 leaves 1.500.000 for November: income Khác 2.000.000, expense Ăn uống 500.000. */
	private void seedOctoberLeftover() {
		insert(2_000_000, income("Khác"), "2026-10-20");
		insert(500_000, expense("Ăn uống"), "2026-10-25");
	}

	private long expense(String name) {
		return categoryId(name, "EXPENSE");
	}

	private long income(String name) {
		return categoryId(name, "INCOME");
	}

	private long categoryId(String name, String type) {
		return jdbc.queryForObject("select id from categories where name = ? and category_type = ?", Long.class, name,
				type);
	}

	private void setCategoryLimit(long categoryId, Long limit) {
		jdbc.update("update categories set monthly_limit = ? where id = ?", limit, categoryId);
	}

	private void insert(long amount, long categoryId, String date) {
		jdbc.update("""
				insert into transactions (amount, category_id, entry_date, created_at, updated_at)
				values (?, ?, ?, ?, ?)""", amount, categoryId, LocalDate.parse(date), NOW, NOW);
	}

}
