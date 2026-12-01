package com.thuchi.summary;

import java.time.LocalDate;

/**
 * One day (month summary) or one month (year summary, dated the first of the month). {@code balance} is the money
 * left at the end of that day or month, carried over from everything before it.
 */
public record PeriodRowDto(LocalDate date, int count, long expense, long income, long balance, boolean overBudget) {

}
