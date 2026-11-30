package com.thuchi.common;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class MoneyTest {

	@Test
	void formatsThousandsWithDots() {
		assertThat(Money.format(35000)).isEqualTo("35.000đ");
		assertThat(Money.format(1250000)).isEqualTo("1.250.000đ");
		assertThat(Money.format(1234567)).isEqualTo("1.234.567đ");
	}

	@Test
	void formatsZeroAndSmallAmounts() {
		assertThat(Money.format(0)).isEqualTo("0đ");
		assertThat(Money.format(999)).isEqualTo("999đ");
	}

	@Test
	void formatsNegativeWithLeadingMinus() {
		assertThat(Money.format(-420000)).isEqualTo("-420.000đ");
	}

	@Test
	void formatsLongMinValueWithoutOverflow() {
		assertThat(Money.format(Long.MIN_VALUE)).isEqualTo("-9.223.372.036.854.775.808đ");
	}

}
