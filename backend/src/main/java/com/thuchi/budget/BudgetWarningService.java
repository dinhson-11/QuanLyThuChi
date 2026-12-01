package com.thuchi.budget;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.thuchi.category.Category;
import com.thuchi.category.CategoryType;
import com.thuchi.common.Money;
import com.thuchi.transaction.TransactionRepository;

/** Reports which spending budgets are over their limit after a change on a given day in a given category. */
@Service
@Transactional(readOnly = true)
public class BudgetWarningService {

	private static final DateTimeFormatter DAY_FORMAT = DateTimeFormatter.ofPattern("dd/MM");

	private final BudgetService budgetService;

	private final TransactionRepository transactions;

	BudgetWarningService(BudgetService budgetService, TransactionRepository transactions) {
		this.budgetService = budgetService;
		this.transactions = transactions;
	}

	/**
	 * Only budgets that are {@code OVER} (spent above the limit) are returned, in the order daily, monthly, category.
	 * The month may spend its opening balance plus its income, so a change to an income can put it over too; the
	 * daily and category budgets only concern expenses. Totals are read from the database, so callers must have
	 * applied the pending change first; the sum queries auto-flush it within the same transaction.
	 */
	public List<BudgetWarning> warningsFor(LocalDate date, Category category) {
		List<BudgetWarning> warnings = new ArrayList<>();
		boolean isExpense = category.getType() == CategoryType.EXPENSE;
		BudgetDto budget = budgetService.get();
		YearMonth month = YearMonth.from(date);
		LocalDate firstDay = month.atDay(1);
		LocalDate lastDay = month.atEndOfMonth();

		if (isExpense && budget.dailyLimit() != null) {
			long spent = transactions.sumExpense(date, date);
			addIfOver(warnings, "DAILY", budget.dailyLimit(), spent,
					"Đã vượt ngân sách ngày " + DAY_FORMAT.format(date));
		}
		warnings.addAll(monthlyWarningsFor(date));
		if (isExpense && category.getMonthlyLimit() != null) {
			long spent = transactions.sumExpenseForCategory(category.getId(), firstDay, lastDay);
			addIfOver(warnings, "CATEGORY", category.getMonthlyLimit(), spent,
					"Chủ đề " + category.getName() + " đã vượt hạn mức tháng " + date.getMonthValue());
		}
		return warnings;
	}

	/**
	 * The {@code MONTHLY} warning of the month containing {@code date}, if that month spent more than its opening
	 * balance plus its income; otherwise empty.
	 */
	public List<BudgetWarning> monthlyWarningsFor(LocalDate date) {
		List<BudgetWarning> warnings = new ArrayList<>();
		YearMonth month = YearMonth.from(date);
		LocalDate firstDay = month.atDay(1);
		LocalDate lastDay = month.atEndOfMonth();
		long available = transactions.balanceBefore(firstDay) + transactions.sumIncome(firstDay, lastDay);
		addIfOver(warnings, "MONTHLY", available, transactions.sumExpense(firstDay, lastDay),
				"Đã tiêu vượt số dư tháng " + date.getMonthValue());
		return warnings;
	}

	private static void addIfOver(List<BudgetWarning> warnings, String kind, long limit, long spent,
			String messagePrefix) {
		if (BudgetMath.status(spent, limit) == BudgetStatus.OVER) {
			long overBy = spent - limit;
			warnings.add(new BudgetWarning(kind, limit, spent, overBy, messagePrefix + " thêm " + Money.format(overBy)));
		}
	}

}
