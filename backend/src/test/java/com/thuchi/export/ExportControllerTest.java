package com.thuchi.export;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.ByteArrayInputStream;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;

import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.DateUtil;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.thuchi.budget.BudgetDto;
import com.thuchi.budget.BudgetService;
import com.thuchi.summary.CategoryAmountDto;
import com.thuchi.summary.Period;
import com.thuchi.summary.SummaryDto;
import com.thuchi.summary.SummaryService;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class ExportControllerTest {

	private static final String URL = "/api/v1/export";

	private static final String XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

	private static final OffsetDateTime NOW = OffsetDateTime.parse("2026-11-01T00:00:00Z");

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcTemplate jdbc;

	@Autowired
	BudgetService budgetService;

	@Autowired
	SummaryService summaryService;

	@Autowired
	ExcelExportService exportService;

	// ---- response ----

	@Test
	void headersAndFilename() throws Exception {
		seedNovember();

		mvc.perform(get(URL).param("period", "MONTH").param("date", "2026-11-30"))
				.andExpect(status().isOk())
				.andExpect(content().contentType(XLSX))
				.andExpect(header().string("Content-Disposition", "attachment; filename=\"thu-chi-2026-11.xlsx\""));
	}

	@Test
	void browserDownloadLinkAcceptHeaderStillGetsTheFile() throws Exception {
		// what a browser sends when following <a href="/api/v1/export?..." download>
		mvc.perform(get(URL).param("period", "MONTH").param("date", "2026-11-30")
				.accept("text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"))
				.andExpect(status().isOk())
				.andExpect(content().contentType(XLSX));
	}

	@Test
	void filenameFollowsThePeriod() {
		assertThat(exportService.fileName(Period.DAY, LocalDate.parse("2026-11-30"))).isEqualTo("thu-chi-2026-11-30.xlsx");
		assertThat(exportService.fileName(Period.DAY, LocalDate.parse("2026-01-05"))).isEqualTo("thu-chi-2026-01-05.xlsx");
		assertThat(exportService.fileName(Period.MONTH, LocalDate.parse("2026-11-30"))).isEqualTo("thu-chi-2026-11.xlsx");
		assertThat(exportService.fileName(Period.MONTH, LocalDate.parse("2026-03-01"))).isEqualTo("thu-chi-2026-03.xlsx");
		assertThat(exportService.fileName(Period.YEAR, LocalDate.parse("2026-11-30"))).isEqualTo("thu-chi-2026.xlsx");
	}

	@Test
	void invalidParametersAreRejectedWithTheSharedMessages() throws Exception {
		mvc.perform(get(URL).param("period", "WEEK").param("date", "2026-11-30"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.period").value("Kỳ báo cáo phải là DAY, MONTH hoặc YEAR"));
		mvc.perform(get(URL).param("period", "MONTH").param("date", "30/11/2026"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.date").value("Ngày không hợp lệ"));
		mvc.perform(get(URL).param("date", "2026-11-30"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.period").value("Thiếu kỳ báo cáo"));
		mvc.perform(get(URL).param("period", "MONTH"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.date").value("Thiếu ngày"));
	}

	// ---- sheet "Chi tiết" ----

	@Test
	void detailSheetRowsSortedAscending() throws Exception {
		// inserted out of order; the two 10/11 rows differ only by created_at
		insert(300_000, expense("Ăn uống"), "2026-11-10", "bữa tối", "2026-11-10T19:00:00Z");
		insert(15_000_000, income("Lương"), "2026-11-01", null, "2026-11-01T08:00:00Z");
		insert(120_000, expense("Đi lại"), "2026-11-10", "taxi", "2026-11-10T07:00:00Z");
		insert(1_150_000, expense("Mua sắm"), "2026-11-28", null, "2026-11-28T10:00:00Z");
		// outside the month: must not appear
		insert(111_000, expense("Ăn uống"), "2026-10-31", "tháng trước", "2026-10-31T10:00:00Z");
		insert(222_000, expense("Ăn uống"), "2026-12-01", "tháng sau", "2026-12-01T10:00:00Z");

		try (XSSFWorkbook workbook = export("MONTH", "2026-11-30")) {
			Sheet sheet = workbook.getSheet("Chi tiết");
			assertThat(sheet).isNotNull();

			Row header = sheet.getRow(0);
			assertThat(cells(header)).containsExactly("Ngày", "Loại", "Chủ đề", "Số tiền", "Mô tả");
			assertThat(sheet.getLastRowNum()).isEqualTo(4);

			// row 1: earliest day, an income
			Row first = sheet.getRow(1);
			Cell date = first.getCell(0);
			assertThat(date.getCellType()).isEqualTo(CellType.NUMERIC);
			assertThat(DateUtil.isCellDateFormatted(date)).isTrue();
			assertThat(date.getLocalDateTimeCellValue().toLocalDate()).isEqualTo(LocalDate.parse("2026-11-01"));
			assertThat(date.getCellStyle().getDataFormatString()).isEqualTo("dd/mm/yyyy");
			assertThat(first.getCell(1).getStringCellValue()).isEqualTo("Thu");
			assertThat(first.getCell(2).getStringCellValue()).isEqualTo("Lương");
			Cell amount = first.getCell(3);
			assertThat(amount.getCellType()).isEqualTo(CellType.NUMERIC);
			assertThat(amount.getNumericCellValue()).isEqualTo(15_000_000d);
			assertThat(amount.getCellStyle().getDataFormatString()).isEqualTo("#,##0");

			// rows 2 and 3: same day, ordered by created_at ascending
			assertThat(sheet.getRow(2).getCell(1).getStringCellValue()).isEqualTo("Chi");
			assertThat(sheet.getRow(2).getCell(4).getStringCellValue()).isEqualTo("taxi");
			assertThat(sheet.getRow(2).getCell(3).getNumericCellValue()).isEqualTo(120_000d);
			assertThat(sheet.getRow(3).getCell(4).getStringCellValue()).isEqualTo("bữa tối");

			// row 4: latest day, no description
			Row last = sheet.getRow(4);
			assertThat(last.getCell(0).getLocalDateTimeCellValue().toLocalDate()).isEqualTo(LocalDate.parse("2026-11-28"));
			assertThat(last.getCell(2).getStringCellValue()).isEqualTo("Mua sắm");
			assertThat(last.getCell(4)).satisfiesAnyOf(cell -> assertThat(cell).isNull(),
					cell -> assertThat(cell.getStringCellValue()).isEmpty());
		}
	}

	@Test
	void vietnameseAndEmojiPreserved() throws Exception {
		insert(45_000, expense("Ăn uống"), "2026-11-10", "Phở bò 🍜 – quán Thìn", "2026-11-10T07:00:00Z");

		try (XSSFWorkbook workbook = export("MONTH", "2026-11-10")) {
			assertThat(workbook.getSheetName(0)).isEqualTo("Chi tiết");
			assertThat(workbook.getSheetName(1)).isEqualTo("Tổng hợp");
			assertThat(workbook.getSheet("Chi tiết").getRow(1).getCell(4).getStringCellValue())
					.isEqualTo("Phở bò 🍜 – quán Thìn");
			assertThat(workbook.getSheet("Chi tiết").getRow(1).getCell(2).getStringCellValue()).isEqualTo("Ăn uống");
		}
	}

	@Test
	void descriptionStartingWithEqualsIsStoredAsPlainText() throws Exception {
		insert(10_000, expense("Khác"), "2026-11-10", "=1+1", "2026-11-10T07:00:00Z");

		try (XSSFWorkbook workbook = export("MONTH", "2026-11-10")) {
			Cell description = workbook.getSheet("Chi tiết").getRow(1).getCell(4);
			assertThat(description.getCellType()).isEqualTo(CellType.STRING);
			assertThat(description.getStringCellValue()).isEqualTo("=1+1");
		}
	}

	// ---- sheet "Tổng hợp" ----

	@Test
	void summarySheetMatchesSummaryApi() throws Exception {
		seedNovember();
		setCategoryLimit(expense("Ăn uống"), 2_000_000L);
		LocalDate date = LocalDate.parse("2026-11-30");
		SummaryDto summary = summaryService.summarize(Period.MONTH, date);

		try (XSSFWorkbook workbook = export("MONTH", "2026-11-30")) {
			Sheet sheet = workbook.getSheet("Tổng hợp");
			assertThat(sheet).isNotNull();

			assertThat(labelled(sheet, "Kỳ").getCell(1).getStringCellValue()).isEqualTo("Tháng 11/2026");
			Row opening = labelled(sheet, "Dư đầu kỳ");
			assertThat(number(opening, 1)).isEqualTo(summary.openingBalance()).isZero();
			assertThat(opening.getRowNum()).isEqualTo(labelled(sheet, "Tổng thu").getRowNum() - 1);
			assertThat(number(labelled(sheet, "Tổng thu"), 1)).isEqualTo(summary.totalIncome()).isEqualTo(15_000_000L);
			assertThat(number(labelled(sheet, "Tổng chi"), 1)).isEqualTo(summary.totalExpense()).isEqualTo(6_420_000L);
			assertThat(number(labelled(sheet, "Còn dư"), 1)).isEqualTo(summary.balance()).isEqualTo(8_580_000L);
			assertThat(labelled(sheet, "Tổng chi").getCell(1).getCellStyle().getDataFormatString()).isEqualTo("#,##0");
			// the monthly budget is the opening balance plus the month's income
			assertThat(number(labelled(sheet, "Ngân sách"), 1)).isEqualTo(summary.budget().limit()).isEqualTo(15_000_000L);

			// blank separator row, then the table header with the limit column (month only)
			int headerIndex = tableHeaderIndex(sheet);
			Row separator = sheet.getRow(headerIndex - 1);
			assertThat(separator == null || cells(separator).stream().allMatch(String::isEmpty)).isTrue();
			assertThat(cells(sheet.getRow(headerIndex))).containsExactly("Loại", "Chủ đề", "Số tiền", "%", "Hạn mức tháng");

			// expense block first, then income - each in the API's order
			List<Row> table = tableRows(sheet, headerIndex);
			assertThat(table).hasSize(summary.expenseByCategory().size() + summary.incomeByCategory().size())
					.hasSize(6);
			int index = 0;
			for (CategoryAmountDto expected : summary.expenseByCategory()) {
				assertCategoryRow(table.get(index++), "Chi", expected);
			}
			for (CategoryAmountDto expected : summary.incomeByCategory()) {
				assertCategoryRow(table.get(index++), "Thu", expected);
			}

			// spot checks against the fixture itself, not only against the service
			Row topExpense = table.get(0);
			assertThat(topExpense.getCell(1).getStringCellValue()).isEqualTo("Ăn uống");
			assertThat(number(topExpense, 2)).isEqualTo(2_310_000L);
			assertThat(number(topExpense, 3)).isEqualTo(36L);
			assertThat(number(topExpense, 4)).isEqualTo(2_000_000L);
			assertThat(table.get(1).getCell(4)).satisfiesAnyOf(cell -> assertThat(cell).isNull(),
					cell -> assertThat(cell.getCellType()).isEqualTo(CellType.BLANK));
			Row salary = table.get(5);
			assertThat(salary.getCell(0).getStringCellValue()).isEqualTo("Thu");
			assertThat(salary.getCell(1).getStringCellValue()).isEqualTo("Lương");
			assertThat(number(salary, 2)).isEqualTo(15_000_000L);
			assertThat(number(salary, 3)).isEqualTo(100L);
		}
	}

	@Test
	void summarySheetShowsBudgetRowOnlyWhenOneApplies() throws Exception {
		seedNovember();

		try (XSSFWorkbook workbook = export("MONTH", "2026-11-30")) {
			Row budget = labelled(workbook.getSheet("Tổng hợp"), "Ngân sách");
			assertThat(number(budget, 1)).isEqualTo(15_000_000L);
			assertThat(budget.getCell(1).getCellStyle().getDataFormatString()).isEqualTo("#,##0");
		}

		// no daily limit is set, so a day view has no budget
		try (XSSFWorkbook workbook = export("DAY", "2026-11-28")) {
			assertThat(findLabelled(workbook.getSheet("Tổng hợp"), "Ngân sách")).isNull();
		}
	}

	@Test
	void dayExportCoversOnlyThatDay() throws Exception {
		seedNovember();
		budgetService.update(new BudgetDto(1_000_000L, null));

		mvc.perform(get(URL).param("period", "DAY").param("date", "2026-11-28"))
				.andExpect(header().string("Content-Disposition", "attachment; filename=\"thu-chi-2026-11-28.xlsx\""));

		try (XSSFWorkbook workbook = export("DAY", "2026-11-28")) {
			assertThat(workbook.getSheet("Chi tiết").getLastRowNum()).isEqualTo(1);
			Sheet summary = workbook.getSheet("Tổng hợp");
			assertThat(labelled(summary, "Kỳ").getCell(1).getStringCellValue()).isEqualTo("Ngày 28/11/2026");
			assertThat(number(labelled(summary, "Dư đầu kỳ"), 1)).isEqualTo(9_730_000L);
			assertThat(number(labelled(summary, "Tổng thu"), 1)).isZero();
			assertThat(number(labelled(summary, "Tổng chi"), 1)).isEqualTo(1_150_000L);
			assertThat(number(labelled(summary, "Còn dư"), 1)).isEqualTo(8_580_000L);
			assertThat(number(labelled(summary, "Ngân sách"), 1)).isEqualTo(1_000_000L);
			// no limit column outside a month view
			assertThat(cells(summary.getRow(tableHeaderIndex(summary)))).containsExactly("Loại", "Chủ đề", "Số tiền", "%");
		}
	}

	@Test
	void yearExportHasNoLimitColumn() throws Exception {
		seedNovember();
		insert(250_000, expense("Ăn uống"), "2026-10-05", null, "2026-10-05T08:00:00Z");
		setCategoryLimit(expense("Ăn uống"), 2_000_000L);
		budgetService.update(new BudgetDto(1_000_000L, 6_000_000L));

		mvc.perform(get(URL).param("period", "YEAR").param("date", "2026-06-15"))
				.andExpect(header().string("Content-Disposition", "attachment; filename=\"thu-chi-2026.xlsx\""));

		try (XSSFWorkbook workbook = export("YEAR", "2026-06-15")) {
			assertThat(workbook.getSheet("Chi tiết").getLastRowNum()).isEqualTo(10);

			Sheet sheet = workbook.getSheet("Tổng hợp");
			assertThat(labelled(sheet, "Kỳ").getCell(1).getStringCellValue()).isEqualTo("Năm 2026");
			assertThat(number(labelled(sheet, "Tổng chi"), 1)).isEqualTo(6_670_000L);
			assertThat(findLabelled(sheet, "Ngân sách")).isNull();

			int headerIndex = tableHeaderIndex(sheet);
			assertThat(cells(sheet.getRow(headerIndex))).containsExactly("Loại", "Chủ đề", "Số tiền", "%");
			for (Row row : tableRows(sheet, headerIndex)) {
				assertThat(row.getLastCellNum()).isLessThanOrEqualTo((short) 4);
			}
			assertThat(allText(sheet)).doesNotContain("Hạn mức tháng");
		}
	}

	@Test
	void emptyRangeStillProducesBothSheets() throws Exception {
		try (XSSFWorkbook workbook = export("MONTH", "2020-01-15")) {
			assertThat(workbook.getSheet("Chi tiết").getLastRowNum()).isZero();
			Sheet sheet = workbook.getSheet("Tổng hợp");
			assertThat(number(labelled(sheet, "Dư đầu kỳ"), 1)).isZero();
			assertThat(number(labelled(sheet, "Tổng thu"), 1)).isZero();
			assertThat(number(labelled(sheet, "Tổng chi"), 1)).isZero();
			assertThat(findLabelled(sheet, "Ngân sách")).isNull();
			assertThat(tableRows(sheet, tableHeaderIndex(sheet))).isEmpty();
		}
	}

	// ---- helpers ----

	private XSSFWorkbook export(String period, String date) throws Exception {
		byte[] bytes = mvc.perform(get(URL).param("period", period).param("date", date))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsByteArray();
		return new XSSFWorkbook(new ByteArrayInputStream(bytes));
	}

	private static void assertCategoryRow(Row row, String type, CategoryAmountDto expected) {
		assertThat(row.getCell(0).getStringCellValue()).isEqualTo(type);
		assertThat(row.getCell(1).getStringCellValue()).isEqualTo(expected.name());
		assertThat(number(row, 2)).isEqualTo(expected.amount());
		assertThat(row.getCell(3).getCellType()).isEqualTo(CellType.NUMERIC);
		assertThat(number(row, 3)).isEqualTo(expected.percent());
		Cell limit = row.getCell(4);
		if (expected.monthlyLimit() == null) {
			assertThat(limit == null || limit.getCellType() == CellType.BLANK).isTrue();
		}
		else {
			assertThat(limit.getCellType()).isEqualTo(CellType.NUMERIC);
			assertThat(number(row, 4)).isEqualTo(expected.monthlyLimit());
		}
	}

	private static long number(Row row, int column) {
		Cell cell = row.getCell(column);
		assertThat(cell.getCellType()).isEqualTo(CellType.NUMERIC);
		return (long) cell.getNumericCellValue();
	}

	private static Row findLabelled(Sheet sheet, String label) {
		for (Row row : sheet) {
			Cell cell = row.getCell(0);
			if (cell != null && cell.getCellType() == CellType.STRING && cell.getStringCellValue().equals(label)) {
				return row;
			}
		}
		return null;
	}

	private static Row labelled(Sheet sheet, String label) {
		Row row = findLabelled(sheet, label);
		assertThat(row).as("row labelled " + label).isNotNull();
		return row;
	}

	/** The table header is the row that starts with "Loại" and "Chủ đề". */
	private static int tableHeaderIndex(Sheet sheet) {
		for (Row row : sheet) {
			if (cells(row).size() >= 2 && cells(row).get(0).equals("Loại") && cells(row).get(1).equals("Chủ đề")) {
				return row.getRowNum();
			}
		}
		throw new AssertionError("no table header in sheet " + sheet.getSheetName());
	}

	private static List<Row> tableRows(Sheet sheet, int headerIndex) {
		List<Row> rows = new ArrayList<>();
		for (int i = headerIndex + 1; i <= sheet.getLastRowNum(); i++) {
			if (sheet.getRow(i) != null) {
				rows.add(sheet.getRow(i));
			}
		}
		return rows;
	}

	/** Cell texts left to right up to the last cell of the row; non-text cells read as their number or "". */
	private static List<String> cells(Row row) {
		List<String> values = new ArrayList<>();
		if (row == null) {
			return values;
		}
		for (int i = 0; i < row.getLastCellNum(); i++) {
			Cell cell = row.getCell(i);
			values.add(cell == null ? "" : switch (cell.getCellType()) {
				case STRING -> cell.getStringCellValue();
				case NUMERIC -> String.valueOf(cell.getNumericCellValue());
				default -> "";
			});
		}
		return values;
	}

	private static String allText(Sheet sheet) {
		StringBuilder text = new StringBuilder();
		for (Row row : sheet) {
			text.append(String.join("|", cells(row))).append('\n');
		}
		return text.toString();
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

	private void insert(long amount, long categoryId, String date, String description, String createdAt) {
		OffsetDateTime created = OffsetDateTime.parse(createdAt);
		jdbc.update("""
				insert into transactions (amount, category_id, entry_date, description, created_at, updated_at)
				values (?, ?, ?, ?, ?, ?)""", amount, categoryId, LocalDate.parse(date), description,
				created, created);
	}

}
