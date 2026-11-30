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

/** Reports which spending budgets are over their limit for a given day and expense category. */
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
	 * Income categories never warn. Totals are read from the database, so callers must have applied the pending
	 * change first; the sum queries auto-flush it within the same transaction.
	 */
	public List<BudgetWarning> warningsFor(LocalDate date, Category category) {
		List<BudgetWarning> warnings = new ArrayList<>();
		if (category.getType() == CategoryType.INCOME) {
			return warnings;
		}
		BudgetDto budget = budgetService.get();
		YearMonth month = YearMonth.from(date);
		LocalDate firstDay = month.atDay(1);
		LocalDate lastDay = month.atEndOfMonth();

		if (budget.dailyLimit() != null) {
			long spent = transactions.sumExpense(date, date);
			addIfOver(warnings, "DAILY", budget.dailyLimit(), spent,
					"Đã vượt ngân sách ngày " + DAY_FORMAT.format(date));
		}
		if (budget.monthlyLimit() != null) {
			long spent = transactions.sumExpense(firstDay, lastDay);
			addIfOver(warnings, "MONTHLY", budget.monthlyLimit(), spent,
					"Đã vượt ngân sách tháng " + date.getMonthValue());
		}
		if (category.getMonthlyLimit() != null) {
			long spent = transactions.sumExpenseForCategory(category.getId(), firstDay, lastDay);
			addIfOver(warnings, "CATEGORY", category.getMonthlyLimit(), spent,
					"Chủ đề " + category.getName() + " đã vượt hạn mức tháng " + date.getMonthValue());
		}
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
