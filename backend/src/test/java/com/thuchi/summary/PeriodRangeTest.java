package com.thuchi.summary;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;

import org.junit.jupiter.api.Test;

class PeriodRangeTest {

	@Test
	void monthCoversFirstToLastDay() {
		assertThat(PeriodRange.of(Period.MONTH, LocalDate.of(2026, 2, 15)))
				.isEqualTo(new PeriodRange(LocalDate.of(2026, 2, 1), LocalDate.of(2026, 2, 28)));
	}

	@Test
	void yearCoversJanuaryFirstToDecemberLast() {
		assertThat(PeriodRange.of(Period.YEAR, LocalDate.of(2026, 11, 30)))
				.isEqualTo(new PeriodRange(LocalDate.of(2026, 1, 1), LocalDate.of(2026, 12, 31)));
	}

	@Test
	void dayIsASingleDay() {
		LocalDate day = LocalDate.of(2026, 11, 30);

		assertThat(PeriodRange.of(Period.DAY, day)).isEqualTo(new PeriodRange(day, day));
	}

	@Test
	void monthEndsOnLeapDay() {
		assertThat(PeriodRange.of(Period.MONTH, LocalDate.of(2028, 2, 10)).to()).isEqualTo(LocalDate.of(2028, 2, 29));
	}

	@Test
	void monthOfThirtyOneDaysFromItsFirstDay() {
		assertThat(PeriodRange.of(Period.MONTH, LocalDate.of(2026, 12, 1)))
				.isEqualTo(new PeriodRange(LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31)));
	}

}
