package com.thuchi.summary;

import java.time.LocalDate;

/** One day (month summary) or one month (year summary, dated the first of the month). */
public record PeriodRowDto(LocalDate date, int count, long expense, long income, boolean overBudget) {

}
