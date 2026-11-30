package com.thuchi.budget;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class BudgetMathTest {

	@ParameterizedTest
	@CsvSource({ "0,NORMAL", "79,NORMAL", "80,WARNING", "99,WARNING", "100,WARNING", "101,OVER" })
	void statusAgainstLimitOf100(long spent, BudgetStatus expected) {
		assertThat(BudgetMath.status(spent, 100L)).isEqualTo(expected);
	}

	@Test
	void noLimitMeansNoStatus() {
		assertThat(BudgetMath.status(5, null)).isNull();
	}

	@Test
	void maxLimitDoesNotOverflow() {
		long max = 1_000_000_000_000L;
		assertThat(BudgetMath.status(max, max)).isEqualTo(BudgetStatus.WARNING);
	}

}
