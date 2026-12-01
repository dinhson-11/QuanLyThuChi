package com.thuchi.summary;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.thuchi.budget.BudgetDto;
import com.thuchi.budget.BudgetMath;
import com.thuchi.budget.BudgetService;
import com.thuchi.category.Category;
import com.thuchi.category.CategoryType;
import com.thuchi.transaction.Transaction;
import com.thuchi.transaction.TransactionRepository;

/**
 * Income and expense summary for a day, month or year. Everything is accumulated in memory from the period's
 * transactions in {@code long}s; the balance carried in from before the period is one sum query. Budgets compare
 * expenses: against the daily limit for a day, against the opening balance plus the month's income for a month.
 */
@Service
@Transactional(readOnly = true)
public class SummaryService {

	private final TransactionRepository transactions;

	private final BudgetService budgetService;

	SummaryService(TransactionRepository transactions, BudgetService budgetService) {
		this.transactions = transactions;
		this.budgetService = budgetService;
	}

	public SummaryDto summarize(Period period, LocalDate date) {
		PeriodRange range = PeriodRange.of(period, date);
		BudgetDto budget = budgetService.get();

		long totalIncome = 0;
		long totalExpense = 0;
		Map<Long, CategoryTotal> expenseTotals = new HashMap<>();
		Map<Long, CategoryTotal> incomeTotals = new HashMap<>();
		Map<LocalDate, RowTotal> rowTotals = new TreeMap<>();

		for (Transaction transaction : transactions.findInRange(range.from(), range.to(), null)) {
			Category category = transaction.getCategory();
			long amount = transaction.getAmount();
			boolean isIncome = category.getType() == CategoryType.INCOME;
			if (isIncome) {
				totalIncome += amount;
			}
			else {
				totalExpense += amount;
			}
			(isIncome ? incomeTotals : expenseTotals).computeIfAbsent(category.getId(), id -> new CategoryTotal(category))
					.add(amount);

			LocalDate rowDate = rowDate(period, transaction.getEntryDate());
			if (rowDate != null) {
				rowTotals.computeIfAbsent(rowDate, d -> new RowTotal()).add(amount, isIncome);
			}
		}

		long openingBalance = transactions.balanceBefore(range.from());
		long closingBalance = openingBalance + totalIncome - totalExpense;

		Long budgetLimit = switch (period) {
			case DAY -> budget.dailyLimit();
			case MONTH -> monthlyBudget(openingBalance + totalIncome, totalExpense);
			case YEAR -> null;
		};
		BudgetStatusDto budgetStatus = budgetLimit == null ? null
				: new BudgetStatusDto(budgetLimit, totalExpense, BudgetMath.status(totalExpense, budgetLimit));

		return new SummaryDto(period, range.from(), range.to(), openingBalance, totalIncome, totalExpense,
				closingBalance, budgetStatus, breakdown(expenseTotals, totalExpense, period == Period.MONTH),
				breakdown(incomeTotals, totalIncome, false), rows(period, rowTotals, openingBalance, budget.dailyLimit()));
	}

	/**
	 * The money a month may spend: what was left at its start plus what came in during it. A month with neither
	 * money nor spending has nothing to compare, so it has no budget.
	 */
	private static Long monthlyBudget(long available, long spent) {
		return available == 0 && spent == 0 ? null : available;
	}

	/**
	 * Rows newest first, each with the balance at its end, carried forward in date order from the opening balance.
	 * A day is flagged when it spent more than the daily limit, a month when it ended with less than nothing.
	 */
	private static List<PeriodRowDto> rows(Period period, Map<LocalDate, RowTotal> rowTotals, long openingBalance,
			Long dailyLimit) {
		List<PeriodRowDto> rows = new ArrayList<>();
		long balance = openingBalance;
		for (Map.Entry<LocalDate, RowTotal> entry : rowTotals.entrySet()) {
			RowTotal row = entry.getValue();
			balance += row.income - row.expense;
			boolean overBudget = switch (period) {
				case DAY -> false;
				case MONTH -> dailyLimit != null && row.expense > dailyLimit;
				case YEAR -> balance < 0;
			};
			rows.add(new PeriodRowDto(entry.getKey(), row.count, row.expense, row.income, balance, overBudget));
		}
		return rows.reversed();
	}

	/** The row a transaction belongs to: its day in a month summary, the first of its month in a year summary. */
	private static LocalDate rowDate(Period period, LocalDate entryDate) {
		return switch (period) {
			case DAY -> null;
			case MONTH -> entryDate;
			case YEAR -> entryDate.withDayOfMonth(1);
		};
	}

	/** Largest amount first, ties by the category's own sort order; limits are attached only when asked for. */
	private static List<CategoryAmountDto> breakdown(Map<Long, CategoryTotal> totals, long grandTotal,
			boolean withLimits) {
		return totals.values().stream()
				.sorted(Comparator.comparingLong(CategoryTotal::amount).reversed()
						.thenComparingInt(total -> total.category.getSortOrder())
						.thenComparing(total -> total.category.getId()))
				.map(total -> {
					Category category = total.category;
					Long limit = withLimits ? category.getMonthlyLimit() : null;
					return new CategoryAmountDto(category.getId(), category.getName(), category.getIcon(), total.amount,
							(int) Math.round(total.amount * 100.0 / grandTotal), limit,
							BudgetMath.status(total.amount, limit));
				})
				.toList();
	}

	private static final class CategoryTotal {

		private final Category category;

		private long amount;

		CategoryTotal(Category category) {
			this.category = category;
		}

		long amount() {
			return amount;
		}

		void add(long value) {
			amount += value;
		}

	}

	private static final class RowTotal {

		private int count;

		private long expense;

		private long income;

		void add(long amount, boolean isIncome) {
			count++;
			if (isIncome) {
				income += amount;
			}
			else {
				expense += amount;
			}
		}

	}

}
