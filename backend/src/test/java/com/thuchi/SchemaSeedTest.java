package com.thuchi;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
class SchemaSeedTest {

	@Autowired
	JdbcTemplate jdbc;

	@Test
	void expenseCategoriesSeededInOrder() {
		List<String> names = jdbc.queryForList(
				"select name from categories where category_type='EXPENSE' order by sort_order", String.class);

		assertThat(names).containsExactly("Ăn uống", "Đi lại", "Nhà cửa", "Mua sắm", "Giải trí", "Sức khỏe",
				"Học tập", "Hiếu hỉ/Quà tặng", "Khác");
	}

	@Test
	void incomeCategoriesSeededInOrder() {
		List<String> names = jdbc.queryForList(
				"select name from categories where category_type='INCOME' order by sort_order", String.class);

		assertThat(names).containsExactly("Lương", "Thưởng", "Khác");
	}

	@Test
	void budgetRowExistsEmpty() {
		Integer count = jdbc.queryForObject("select count(*) from budget_setting where id=1 and daily_limit is null",
				Integer.class);

		assertThat(count).isEqualTo(1);
	}

	@Test
	void fixedMonthlyBudgetColumnIsGone() {
		Integer count = jdbc.queryForObject("""
				select count(*) from information_schema.columns
				where table_name = 'BUDGET_SETTING' and column_name = 'MONTHLY_LIMIT'""", Integer.class);

		assertThat(count).isZero();
	}

}
