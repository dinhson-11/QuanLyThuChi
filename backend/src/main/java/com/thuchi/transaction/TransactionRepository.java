package com.thuchi.transaction;

import java.time.LocalDate;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TransactionRepository extends JpaRepository<Transaction, Long> {

	/** Transactions with {@code from <= entryDate <= to}, newest first; a {@code null} category means all categories. */
	@Query("""
			select t from Transaction t join fetch t.category c
			where t.entryDate between :from and :to and (:categoryId is null or c.id = :categoryId)
			order by t.entryDate desc, t.createdAt desc, t.id desc""")
	List<Transaction> findInRange(@Param("from") LocalDate from, @Param("to") LocalDate to,
			@Param("categoryId") Long categoryId);

	/** Total spent (expense categories only) with {@code from <= entryDate <= to}. */
	@Query("""
			select coalesce(sum(t.amount), 0L) from Transaction t
			where t.category.type = com.thuchi.category.CategoryType.EXPENSE
			and t.entryDate between :from and :to""")
	long sumExpense(@Param("from") LocalDate from, @Param("to") LocalDate to);

	/** Total received (income categories only) with {@code from <= entryDate <= to}. */
	@Query("""
			select coalesce(sum(t.amount), 0L) from Transaction t
			where t.category.type = com.thuchi.category.CategoryType.INCOME
			and t.entryDate between :from and :to""")
	long sumIncome(@Param("from") LocalDate from, @Param("to") LocalDate to);

	/** Money left before {@code date}: all income minus all expenses with {@code entryDate < date}. */
	@Query("""
			select coalesce(sum(case when t.category.type = com.thuchi.category.CategoryType.INCOME
				then t.amount else -t.amount end), 0L) from Transaction t
			where t.entryDate < :date""")
	long balanceBefore(@Param("date") LocalDate date);

	@Query("""
			select coalesce(sum(t.amount), 0L) from Transaction t
			where t.category.id = :categoryId and t.entryDate between :from and :to""")
	long sumExpenseForCategory(@Param("categoryId") long categoryId, @Param("from") LocalDate from,
			@Param("to") LocalDate to);

}
