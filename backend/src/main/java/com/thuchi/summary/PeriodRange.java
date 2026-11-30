package com.thuchi.summary;

import java.time.LocalDate;
import java.time.YearMonth;

/** Inclusive date range covered by a summary period. */
public record PeriodRange(LocalDate from, LocalDate to) {

	public static PeriodRange of(Period period, LocalDate date) {
		return switch (period) {
			case DAY -> new PeriodRange(date, date);
			case MONTH -> {
				YearMonth month = YearMonth.from(date);
				yield new PeriodRange(month.atDay(1), month.atEndOfMonth());
			}
			case YEAR -> new PeriodRange(LocalDate.of(date.getYear(), 1, 1), LocalDate.of(date.getYear(), 12, 31));
		};
	}

}
