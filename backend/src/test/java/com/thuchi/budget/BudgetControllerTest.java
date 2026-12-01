package com.thuchi.budget;

import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class BudgetControllerTest {

	private static final String URL = "/api/v1/budget";

	@Autowired
	MockMvc mvc;

	@Test
	void initiallyEmpty() throws Exception {
		mvc.perform(get(URL))
				.andExpect(status().isOk())
				.andExpect(content().json("""
						{"dailyLimit":null}""", true));
	}

	@Test
	void updateAndRead() throws Exception {
		update("""
				{"dailyLimit":200000}""")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.dailyLimit").value(200000));

		mvc.perform(get(URL))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.dailyLimit").value(200000));
	}

	@Test
	void clearLimitWithNull() throws Exception {
		update("""
				{"dailyLimit":200000}""").andExpect(status().isOk());

		update("""
				{"dailyLimit":null}""")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.dailyLimit").value(nullValue()));

		mvc.perform(get(URL))
				.andExpect(jsonPath("$.dailyLimit").value(nullValue()));
	}

	@Test
	void staleMonthlyLimitFieldIsIgnored() throws Exception {
		// a browser still holding the old settings page sends the removed field
		update("""
				{"dailyLimit":200000,"monthlyLimit":6000000}""")
				.andExpect(status().isOk())
				.andExpect(content().json("""
						{"dailyLimit":200000}""", true));
	}

	@Test
	void zeroRejected() throws Exception {
		update("""
				{"dailyLimit":0}""")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("Dữ liệu không hợp lệ"))
				.andExpect(jsonPath("$.fieldErrors.dailyLimit").value("Ngân sách phải lớn hơn 0"));
	}

	@Test
	void tooLargeRejected() throws Exception {
		update("""
				{"dailyLimit":1000000000001}""")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.dailyLimit").value("Ngân sách tối đa 1.000.000.000.000đ"));
	}

	@Test
	void maximumAccepted() throws Exception {
		update("""
				{"dailyLimit":1000000000000}""")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.dailyLimit").value(1000000000000L));
	}

	private ResultActions update(String json) throws Exception {
		return mvc.perform(put(URL).contentType(MediaType.APPLICATION_JSON).content(json));
	}

}
