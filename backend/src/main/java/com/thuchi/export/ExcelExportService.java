package com.thuchi.export;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.thuchi.category.CategoryType;
import com.thuchi.summary.CategoryAmountDto;
import com.thuchi.summary.Period;
import com.thuchi.summary.PeriodRange;
import com.thuchi.summary.SummaryDto;
import com.thuchi.summary.SummaryService;
import com.thuchi.transaction.Transaction;
import com.thuchi.transaction.TransactionRepository;

/**
 * Builds the .xlsx export of a day, month or year: a "Chi tiết" sheet with every transaction of the period and a
 * "Tổng hợp" sheet whose figures come straight from {@link SummaryService}, so they always match the screen. The
 * category filter of the transaction list does not apply here: the whole period is exported.
 */
@Service
@Transactional(readOnly = true)
public class ExcelExportService {

	static final String DETAIL_SHEET = "Chi tiết";

	static final String SUMMARY_SHEET = "Tổng hợp";

	private static final String EXPENSE_LABEL = "Chi";

	private static final String INCOME_LABEL = "Thu";

	private static final String DATE_FORMAT = "dd/mm/yyyy";

	private static final String MONEY_FORMAT = "#,##0";

	private static final DateTimeFormatter DAY_TEXT = DateTimeFormatter.ofPattern("dd/MM/yyyy");

	private static final DateTimeFormatter MONTH_TEXT = DateTimeFormatter.ofPattern("MM/yyyy");

	private static final DateTimeFormatter DAY_FILE = DateTimeFormatter.ofPattern("yyyy-MM-dd");

	private static final DateTimeFormatter MONTH_FILE = DateTimeFormatter.ofPattern("yyyy-MM");

	/** Column widths in characters; fixed because auto-sizing needs AWT fonts, which a server may not have. */
	private static final int[] DETAIL_WIDTHS = { 12, 8, 20, 16, 40 };

	private static final int[] SUMMARY_WIDTHS = { 12, 22, 16, 8, 16 };

	private final TransactionRepository transactions;

	private final SummaryService summaryService;

	ExcelExportService(TransactionRepository transactions, SummaryService summaryService) {
		this.transactions = transactions;
		this.summaryService = summaryService;
	}

	public byte[] export(Period period, LocalDate date) {
		PeriodRange range = PeriodRange.of(period, date);
		SummaryDto summary = summaryService.summarize(period, date);
		List<Transaction> rows = new ArrayList<>(transactions.findInRange(range.from(), range.to(), null));
		rows.sort(Comparator.comparing(Transaction::getEntryDate)
				.thenComparing(Transaction::getCreatedAt, Comparator.nullsFirst(Comparator.naturalOrder()))
				.thenComparing(Transaction::getId));

		try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
			Styles styles = new Styles(workbook);
			writeDetails(workbook.createSheet(DETAIL_SHEET), rows, styles);
			writeSummary(workbook.createSheet(SUMMARY_SHEET), period, date, summary, styles);
			workbook.write(out);
			return out.toByteArray();
		}
		catch (IOException ex) {
			throw new UncheckedIOException(ex);
		}
	}

	public String fileName(Period period, LocalDate date) {
		return "thu-chi-" + switch (period) {
			case DAY -> DAY_FILE.format(date);
			case MONTH -> MONTH_FILE.format(date);
			case YEAR -> String.valueOf(date.getYear());
		} + ".xlsx";
	}

	private static void writeDetails(Sheet sheet, List<Transaction> rows, Styles styles) {
		widths(sheet, DETAIL_WIDTHS);
		headerRow(sheet.createRow(0), styles, "Ngày", "Loại", "Chủ đề", "Số tiền", "Mô tả");
		sheet.createFreezePane(0, 1);

		int rowIndex = 1;
		for (Transaction transaction : rows) {
			Row row = sheet.createRow(rowIndex++);
			Cell date = row.createCell(0);
			date.setCellValue(transaction.getEntryDate());
			date.setCellStyle(styles.date);
			row.createCell(1).setCellValue(
					transaction.getCategory().getType() == CategoryType.INCOME ? INCOME_LABEL : EXPENSE_LABEL);
			row.createCell(2).setCellValue(transaction.getCategory().getName());
			money(row, 3, transaction.getAmount(), styles);
			if (transaction.getDescription() != null) {
				row.createCell(4).setCellValue(transaction.getDescription());
			}
		}
	}

	private static void writeSummary(Sheet sheet, Period period, LocalDate date, SummaryDto summary, Styles styles) {
		widths(sheet, SUMMARY_WIDTHS);
		int rowIndex = 0;

		Row periodRow = sheet.createRow(rowIndex++);
		label(periodRow, "Kỳ", styles);
		periodRow.createCell(1).setCellValue(periodText(period, date));
		rowIndex = moneyRow(sheet, rowIndex, "Dư đầu kỳ", summary.openingBalance(), styles);
		rowIndex = moneyRow(sheet, rowIndex, "Tổng thu", summary.totalIncome(), styles);
		rowIndex = moneyRow(sheet, rowIndex, "Tổng chi", summary.totalExpense(), styles);
		rowIndex = moneyRow(sheet, rowIndex, "Còn dư", summary.balance(), styles);
		if (summary.budget() != null) {
			rowIndex = moneyRow(sheet, rowIndex, "Ngân sách", summary.budget().limit(), styles);
		}

		// blank separator row, then the per-category table; the monthly limit only exists in a month view
		rowIndex++;
		boolean withLimit = period == Period.MONTH;
		if (withLimit) {
			headerRow(sheet.createRow(rowIndex++), styles, "Loại", "Chủ đề", "Số tiền", "%", "Hạn mức tháng");
		}
		else {
			headerRow(sheet.createRow(rowIndex++), styles, "Loại", "Chủ đề", "Số tiền", "%");
		}
		for (CategoryAmountDto category : summary.expenseByCategory()) {
			categoryRow(sheet.createRow(rowIndex++), EXPENSE_LABEL, category, withLimit, styles);
		}
		for (CategoryAmountDto category : summary.incomeByCategory()) {
			categoryRow(sheet.createRow(rowIndex++), INCOME_LABEL, category, withLimit, styles);
		}
	}

	private static void categoryRow(Row row, String type, CategoryAmountDto category, boolean withLimit,
			Styles styles) {
		row.createCell(0).setCellValue(type);
		row.createCell(1).setCellValue(category.name());
		money(row, 2, category.amount(), styles);
		row.createCell(3).setCellValue(category.percent());
		if (withLimit && category.monthlyLimit() != null) {
			money(row, 4, category.monthlyLimit(), styles);
		}
	}

	private static String periodText(Period period, LocalDate date) {
		return switch (period) {
			case DAY -> "Ngày " + DAY_TEXT.format(date);
			case MONTH -> "Tháng " + MONTH_TEXT.format(date);
			case YEAR -> "Năm " + date.getYear();
		};
	}

	private static int moneyRow(Sheet sheet, int rowIndex, String label, long amount, Styles styles) {
		Row row = sheet.createRow(rowIndex);
		label(row, label, styles);
		money(row, 1, amount, styles);
		return rowIndex + 1;
	}

	private static void label(Row row, String text, Styles styles) {
		Cell cell = row.createCell(0);
		cell.setCellValue(text);
		cell.setCellStyle(styles.bold);
	}

	private static void money(Row row, int column, long amount, Styles styles) {
		Cell cell = row.createCell(column);
		cell.setCellValue(amount);
		cell.setCellStyle(styles.money);
	}

	private static void headerRow(Row row, Styles styles, String... titles) {
		for (int i = 0; i < titles.length; i++) {
			Cell cell = row.createCell(i);
			cell.setCellValue(titles[i]);
			cell.setCellStyle(styles.bold);
		}
	}

	private static void widths(Sheet sheet, int[] characters) {
		for (int i = 0; i < characters.length; i++) {
			sheet.setColumnWidth(i, characters[i] * 256);
		}
	}

	/** Cell styles are shared per workbook: a workbook only allows a limited number of them. */
	private static final class Styles {

		private final CellStyle bold;

		private final CellStyle date;

		private final CellStyle money;

		Styles(Workbook workbook) {
			Font boldFont = workbook.createFont();
			boldFont.setBold(true);
			bold = workbook.createCellStyle();
			bold.setFont(boldFont);

			date = workbook.createCellStyle();
			date.setDataFormat(workbook.createDataFormat().getFormat(DATE_FORMAT));

			money = workbook.createCellStyle();
			money.setDataFormat(workbook.createDataFormat().getFormat(MONEY_FORMAT));
		}

	}

}
