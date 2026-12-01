package com.thuchi.transaction;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.OffsetDateTime;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import com.jayway.jsonpath.JsonPath;
import com.thuchi.budget.BudgetDto;
import com.thuchi.budget.BudgetService;

import jakarta.persistence.EntityManager;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class TransactionControllerTest {

	private static final String URL = "/api/v1/transactions";

	private static final String CREATED_AT = "2026-11-01T00:00:00Z";

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcTemplate jdbc;

	@Autowired
	BudgetService budgetService;

	@Autowired
	EntityManager em;

	// ---- create / read ----

	@Test
	void createReturns201WithDto() throws Exception {
		seedIncome();
		long food = expense("Ăn uống");
		create(body(45000, food, "2026-11-30", "Cà phê sáng"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.transaction.id").isNumber())
				.andExpect(jsonPath("$.transaction.amount").value(45000))
				.andExpect(jsonPath("$.transaction.categoryId").value(food))
				.andExpect(jsonPath("$.transaction.categoryName").value("Ăn uống"))
				.andExpect(jsonPath("$.transaction.categoryIcon").value("🍜"))
				.andExpect(jsonPath("$.transaction.type").value("EXPENSE"))
				.andExpect(jsonPath("$.transaction.date").value("2026-11-30"))
				.andExpect(jsonPath("$.transaction.description").value("Cà phê sáng"))
				.andExpect(jsonPath("$.transaction.createdAt").isString())
				.andExpect(jsonPath("$.warnings").isArray())
				.andExpect(jsonPath("$.warnings").isEmpty());
	}

	@Test
	void maximumAmountAccepted() throws Exception {
		create(body(1_000_000_000_000L, expense("Ăn uống"), "2026-11-30", null))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.transaction.amount").value(1_000_000_000_000L));
	}

	@Test
	void descriptionUnicodeRoundTrip() throws Exception {
		String description = "Phở bò 🍜 – quán Thìn, với đồng nghiệp";
		create(body(45000, expense("Ăn uống"), "2026-11-30", description)).andExpect(status().isCreated());

		// Force a real database round trip rather than reading the entity back from the session cache.
		em.flush();
		em.clear();

		mvc.perform(get(URL).param("from", "2026-11-30").param("to", "2026-11-30"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].description").value(description));
	}

	@Test
	void blankDescriptionStoredAsNull() throws Exception {
		long id = created(create(body(45000, expense("Ăn uống"), "2026-11-30", "   ")));

		em.flush();
		em.clear();

		mvc.perform(get(URL).param("from", "2026-11-30").param("to", "2026-11-30"))
				.andExpect(jsonPath("$[0].description").value(nullValue()));
		assertThat(jdbc.queryForObject("select description from transactions where id = ?", String.class, id))
				.isNull();
	}

	@Test
	void descriptionIsTrimmed() throws Exception {
		create(body(45000, expense("Ăn uống"), "2026-11-30", "  Cà phê  "))
				.andExpect(jsonPath("$.transaction.description").value("Cà phê"));
	}

	@Test
	void omittedDescriptionIsNull() throws Exception {
		create(body(45000, expense("Ăn uống"), "2026-11-30", null))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.transaction.description").value(nullValue()));
	}

	// ---- validation ----

	@Test
	void zeroAmountRejected() throws Exception {
		create(body(0, expense("Ăn uống"), "2026-11-30", null))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("Dữ liệu không hợp lệ"))
				.andExpect(jsonPath("$.fieldErrors.amount").value("Số tiền phải từ 1đ đến 1.000.000.000.000đ"));
	}

	@Test
	void amountAboveMaximumRejected() throws Exception {
		create(body(1_000_000_000_001L, expense("Ăn uống"), "2026-11-30", null))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.amount").value("Số tiền phải từ 1đ đến 1.000.000.000.000đ"));
	}

	@Test
	void missingAmountRejected() throws Exception {
		create("""
				{"categoryId":%d,"date":"2026-11-30"}""".formatted(expense("Ăn uống")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.amount").value("Nhập số tiền"));
	}

	@Test
	void missingCategoryRejected() throws Exception {
		create("""
				{"amount":45000,"date":"2026-11-30"}""")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.categoryId").value("Chọn chủ đề"));
	}

	@Test
	void missingDateRejected() throws Exception {
		create("""
				{"amount":45000,"categoryId":%d}""".formatted(expense("Ăn uống")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.date").value("Chọn ngày"));
	}

	@Test
	void malformedDateRejected() throws Exception {
		create("""
				{"amount":45000,"categoryId":%d,"date":"30/11/2026"}""".formatted(expense("Ăn uống")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("Dữ liệu không hợp lệ"));
	}

	@Test
	void descriptionOf501CharactersRejected() throws Exception {
		create(body(45000, expense("Ăn uống"), "2026-11-30", "a".repeat(501)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.description").value("Mô tả tối đa 500 ký tự"));
	}

	@Test
	void descriptionOf500CharactersAccepted() throws Exception {
		create(body(45000, expense("Ăn uống"), "2026-11-30", "a".repeat(500))).andExpect(status().isCreated());
	}

	@Test
	void unknownCategoryOnCreateIs404() throws Exception {
		create(body(45000, 999_999, "2026-11-30", null))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.message").value("Không tìm thấy chủ đề"));
	}

	@Test
	void unknownCategoryOnUpdateIs404() throws Exception {
		long id = insert(45000, expense("Ăn uống"), "2026-11-30");
		update(id, body(45000, 999_999, "2026-11-30", null))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.message").value("Không tìm thấy chủ đề"));
	}

	// ---- list ----

	@Test
	void listFiltersByRangeAndCategoryNewestFirst() throws Exception {
		long food = expense("Ăn uống");
		long transport = expense("Đi lại");
		insert(10000, food, "2026-11-28");
		insert(20000, transport, "2026-11-29");
		insert(30000, food, "2026-11-30");

		mvc.perform(get(URL).param("from", "2026-11-29").param("to", "2026-11-30"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[0].date").value("2026-11-30"))
				.andExpect(jsonPath("$[0].amount").value(30000))
				.andExpect(jsonPath("$[1].date").value("2026-11-29"))
				.andExpect(jsonPath("$[1].categoryName").value("Đi lại"));

		mvc.perform(get(URL).param("from", "2026-11-29").param("to", "2026-11-30").param("categoryId",
				Long.toString(food)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].date").value("2026-11-30"))
				.andExpect(jsonPath("$[0].categoryId").value(food));
	}

	@Test
	void sameDayListsLatestCreatedFirst() throws Exception {
		long food = expense("Ăn uống");
		insertAt(10000, food, "2026-11-30", "2026-11-30T08:00:00Z");
		insertAt(20000, food, "2026-11-30", "2026-11-30T09:00:00Z");

		mvc.perform(get(URL).param("from", "2026-11-30").param("to", "2026-11-30"))
				.andExpect(jsonPath("$[0].amount").value(20000))
				.andExpect(jsonPath("$[1].amount").value(10000));
	}

	@Test
	void listOfEmptyRangeIsEmptyArray() throws Exception {
		mvc.perform(get(URL).param("from", "2026-11-01").param("to", "2026-11-30"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$").isArray())
				.andExpect(jsonPath("$").isEmpty());
	}

	@Test
	void listRequiresFrom() throws Exception {
		mvc.perform(get(URL).param("to", "2026-11-30"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.from").value("Thiếu ngày bắt đầu"));
	}

	@Test
	void listRequiresTo() throws Exception {
		mvc.perform(get(URL).param("from", "2026-11-01"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.to").value("Thiếu ngày kết thúc"));
	}

	@Test
	void listRejectsInvalidDate() throws Exception {
		mvc.perform(get(URL).param("from", "30/11/2026").param("to", "2026-11-30"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("Dữ liệu không hợp lệ"));
	}

	// ---- budget warnings ----

	@Test
	void overDailyBudgetWarnsButSaves() throws Exception {
		long food = expense("Ăn uống");
		seedIncome();
		budgetService.update(new BudgetDto(200000L));
		insert(185000, food, "2026-11-30");

		create(body(50000, food, "2026-11-30", null))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.warnings.length()").value(1))
				.andExpect(jsonPath("$.warnings[0].kind").value("DAILY"))
				.andExpect(jsonPath("$.warnings[0].limit").value(200000))
				.andExpect(jsonPath("$.warnings[0].spent").value(235000))
				.andExpect(jsonPath("$.warnings[0].overBy").value(35000))
				.andExpect(jsonPath("$.warnings[0].message").value("Đã vượt ngân sách ngày 30/11 thêm 35.000đ"));

		mvc.perform(get(URL).param("from", "2026-11-30").param("to", "2026-11-30"))
				.andExpect(jsonPath("$.length()").value(2));
	}

	@Test
	void reachingExactlyLimitDoesNotWarn() throws Exception {
		long food = expense("Ăn uống");
		seedIncome();
		budgetService.update(new BudgetDto(200000L));
		insert(150000, food, "2026-11-30");

		create(body(50000, food, "2026-11-30", null))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.warnings").isEmpty());
	}

	@Test
	void monthlyAndCategoryWarnings() throws Exception {
		long food = expense("Ăn uống");
		jdbc.update("update categories set monthly_limit = ? where id = ?", 2_000_000L, food);
		insert(6_000_000, income("Lương"), "2026-11-05");
		insert(2_000_000, food, "2026-11-10");
		insert(100_000, food, "2026-11-11");
		insert(3_000_000, expense("Nhà cửa"), "2026-11-01");
		insert(1_110_000, expense("Mua sắm"), "2026-11-20");
		// December comes after November, so it may not count.
		insert(5_000_000, food, "2026-12-01");

		create(body(210_000, food, "2026-11-12", null))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.warnings.length()").value(2))
				.andExpect(jsonPath("$.warnings[0].kind").value("MONTHLY"))
				.andExpect(jsonPath("$.warnings[0].limit").value(6_000_000))
				.andExpect(jsonPath("$.warnings[0].spent").value(6_420_000))
				.andExpect(jsonPath("$.warnings[0].overBy").value(420_000))
				.andExpect(jsonPath("$.warnings[0].message").value("Đã tiêu vượt số dư tháng 11 thêm 420.000đ"))
				.andExpect(jsonPath("$.warnings[1].kind").value("CATEGORY"))
				.andExpect(jsonPath("$.warnings[1].limit").value(2_000_000))
				.andExpect(jsonPath("$.warnings[1].spent").value(2_310_000))
				.andExpect(jsonPath("$.warnings[1].overBy").value(310_000))
				.andExpect(jsonPath("$.warnings[1].message")
						.value("Chủ đề Ăn uống đã vượt hạn mức tháng 11 thêm 310.000đ"));
	}

	@Test
	void incomeDoesNotTriggerDailyWarnings() throws Exception {
		budgetService.update(new BudgetDto(200000L));
		insert(250000, expense("Ăn uống"), "2026-11-30");

		create(body(5_000_000, income("Lương"), "2026-11-30", null))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.transaction.type").value("INCOME"))
				.andExpect(jsonPath("$.warnings").isEmpty());
	}

	@Test
	void movingIncomeToNextMonthWarnsForTheMonthItLeft() throws Exception {
		long salary = created(create(body(1_000_000, income("Lương"), "2026-11-01", null)));
		insert(800_000, expense("Ăn uống"), "2026-11-10");

		// Taking the income out of November is the same as deleting it there; December is unaffected.
		update(salary, body(1_000_000, income("Lương"), "2026-12-01", null))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.warnings.length()").value(1))
				.andExpect(jsonPath("$.warnings[0].kind").value("MONTHLY"))
				.andExpect(jsonPath("$.warnings[0].limit").value(0))
				.andExpect(jsonPath("$.warnings[0].spent").value(800_000))
				.andExpect(jsonPath("$.warnings[0].message").value("Đã tiêu vượt số dư tháng 11 thêm 800.000đ"));
	}

	@Test
	void reducingIncomeCanPutTheMonthOver() throws Exception {
		long salary = created(create(body(1_000_000, income("Lương"), "2026-11-01", null)));
		insert(800_000, expense("Ăn uống"), "2026-11-10");

		update(salary, body(500_000, income("Lương"), "2026-11-01", null))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.warnings.length()").value(1))
				.andExpect(jsonPath("$.warnings[0].kind").value("MONTHLY"))
				.andExpect(jsonPath("$.warnings[0].limit").value(500_000))
				.andExpect(jsonPath("$.warnings[0].spent").value(800_000))
				.andExpect(jsonPath("$.warnings[0].overBy").value(300_000))
				.andExpect(jsonPath("$.warnings[0].message").value("Đã tiêu vượt số dư tháng 11 thêm 300.000đ"));
	}

	@Test
	void movingIncomeWithinTheMonthReportsItOnce() throws Exception {
		long salary = created(create(body(500_000, income("Lương"), "2026-11-01", null)));
		insert(800_000, expense("Ăn uống"), "2026-11-10");

		update(salary, body(500_000, income("Lương"), "2026-11-02", null))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.warnings.length()").value(1))
				.andExpect(jsonPath("$.warnings[0].message").value("Đã tiêu vượt số dư tháng 11 thêm 300.000đ"));
	}

	@Test
	void deletingIncomeCanPutTheMonthOver() throws Exception {
		long salary = created(create(body(1_000_000, income("Lương"), "2026-11-01", null)));
		insert(800_000, expense("Ăn uống"), "2026-11-10");

		remove(salary)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.warnings.length()").value(1))
				.andExpect(jsonPath("$.warnings[0].kind").value("MONTHLY"))
				.andExpect(jsonPath("$.warnings[0].limit").value(0))
				.andExpect(jsonPath("$.warnings[0].spent").value(800_000))
				.andExpect(jsonPath("$.warnings[0].overBy").value(800_000))
				.andExpect(jsonPath("$.warnings[0].message").value("Đã tiêu vượt số dư tháng 11 thêm 800.000đ"));
	}

	@Test
	void updateEvaluatesNewDate() throws Exception {
		long food = expense("Ăn uống");
		seedIncome();
		budgetService.update(new BudgetDto(200000L));
		insert(190000, food, "2026-11-30");
		long id = insert(50000, food, "2026-11-29");

		update(id, body(50000, food, "2026-11-30", null))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.transaction.date").value("2026-11-30"))
				.andExpect(jsonPath("$.warnings.length()").value(1))
				.andExpect(jsonPath("$.warnings[0].kind").value("DAILY"))
				.andExpect(jsonPath("$.warnings[0].message").value("Đã vượt ngân sách ngày 30/11 thêm 40.000đ"));
	}

	@Test
	void updateMovingAwayFromOverBudgetDayDoesNotWarn() throws Exception {
		long food = expense("Ăn uống");
		seedIncome();
		budgetService.update(new BudgetDto(200000L));
		insert(200000, food, "2026-11-29");
		long id = insert(50000, food, "2026-11-29");

		update(id, body(50000, food, "2026-11-28", null))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.warnings").isEmpty());
	}

	@Test
	void updateReplacesFieldsAndKeepsCreatedAt() throws Exception {
		long id = insert(45000, expense("Ăn uống"), "2026-11-29");
		long transport = expense("Đi lại");

		update(id, body(60000, transport, "2026-11-30", "Grab"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.transaction.id").value(id))
				.andExpect(jsonPath("$.transaction.amount").value(60000))
				.andExpect(jsonPath("$.transaction.categoryId").value(transport))
				.andExpect(jsonPath("$.transaction.categoryName").value("Đi lại"))
				.andExpect(jsonPath("$.transaction.date").value("2026-11-30"))
				.andExpect(jsonPath("$.transaction.description").value("Grab"))
				.andExpect(jsonPath("$.transaction.createdAt").value(CREATED_AT));

		em.flush();
		em.clear();

		mvc.perform(get(URL).param("from", "2026-11-29").param("to", "2026-11-30"))
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].amount").value(60000))
				.andExpect(jsonPath("$[0].categoryName").value("Đi lại"));
	}

	@Test
	void updateUnknownTransactionIs404() throws Exception {
		update(999_999, body(45000, expense("Ăn uống"), "2026-11-30", null))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.message").value("Không tìm thấy khoản ghi"));
	}

	@Test
	void deleteReturnsRemainingWarnings() throws Exception {
		long food = expense("Ăn uống");
		seedIncome();
		budgetService.update(new BudgetDto(200000L));
		insert(150000, food, "2026-11-30");
		insert(100000, food, "2026-11-30");
		long id = insert(100000, food, "2026-11-30");

		remove(id)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.transaction").value(nullValue()))
				.andExpect(jsonPath("$.warnings.length()").value(1))
				.andExpect(jsonPath("$.warnings[0].kind").value("DAILY"))
				.andExpect(jsonPath("$.warnings[0].spent").value(250000))
				.andExpect(jsonPath("$.warnings[0].overBy").value(50000))
				.andExpect(jsonPath("$.warnings[0].message").value("Đã vượt ngân sách ngày 30/11 thêm 50.000đ"));

		mvc.perform(get(URL).param("from", "2026-11-30").param("to", "2026-11-30"))
				.andExpect(jsonPath("$.length()").value(2));
	}

	@Test
	void deleteBackUnderLimitHasNoWarnings() throws Exception {
		long food = expense("Ăn uống");
		seedIncome();
		budgetService.update(new BudgetDto(200000L));
		insert(150000, food, "2026-11-30");
		long id = insert(100000, food, "2026-11-30");

		remove(id)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.transaction").value(nullValue()))
				.andExpect(jsonPath("$.warnings").isEmpty());
	}

	@Test
	void deleteUnknownTransactionIs404() throws Exception {
		remove(999_999)
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.message").value("Không tìm thấy khoản ghi"));
	}

	@Test
	void canSaveToHiddenCategory() throws Exception {
		long food = expense("Ăn uống");
		long id = insert(45000, food, "2026-11-30");
		jdbc.update("update categories set hidden = true where id = ?", food);

		update(id, body(55000, food, "2026-11-30", null))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.transaction.amount").value(55000))
				.andExpect(jsonPath("$.transaction.categoryId").value(food));
	}

	// ---- helpers ----

	private ResultActions create(String json) throws Exception {
		return mvc.perform(post(URL).contentType(MediaType.APPLICATION_JSON).content(json));
	}

	private ResultActions update(long id, String json) throws Exception {
		return mvc.perform(put(URL + "/" + id).contentType(MediaType.APPLICATION_JSON).content(json));
	}

	private ResultActions remove(long id) throws Exception {
		return mvc.perform(delete(URL + "/" + id));
	}

	private long created(ResultActions result) throws Exception {
		String json = result.andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
		return ((Number) JsonPath.read(json, "$.transaction.id")).longValue();
	}

	private static String body(long amount, long categoryId, String date, String description) {
		String descriptionJson = description == null ? "null" : "\"" + description + "\"";
		return """
				{"amount":%d,"categoryId":%d,"date":"%s","description":%s}""".formatted(amount, categoryId, date,
				descriptionJson);
	}

	/** Gives November plenty of money, so tests about other budgets never see a monthly warning. */
	private void seedIncome() {
		insert(100_000_000, income("Lương"), "2026-11-01");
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

	private long insert(long amount, long categoryId, String date) {
		return insertAt(amount, categoryId, date, CREATED_AT);
	}

	private long insertAt(long amount, long categoryId, String date, String createdAt) {
		OffsetDateTime timestamp = OffsetDateTime.parse(createdAt);
		jdbc.update("""
				insert into transactions (amount, category_id, entry_date, created_at, updated_at)
				values (?, ?, ?, ?, ?)""", amount, categoryId, LocalDate.parse(date), timestamp, timestamp);
		return jdbc.queryForObject("select max(id) from transactions", Long.class);
	}

}
