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
						{"dailyLimit":null,"monthlyLimit":null}""", true));
	}

	@Test
	void updateAndRead() throws Exception {
		update("""
				{"dailyLimit":200000,"monthlyLimit":6000000}""")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.dailyLimit").value(200000))
				.andExpect(jsonPath("$.monthlyLimit").value(6000000));

		mvc.perform(get(URL))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.dailyLimit").value(200000))
				.andExpect(jsonPath("$.monthlyLimit").value(6000000));
	}

	@Test
	void clearLimitWithNull() throws Exception {
		update("""
				{"dailyLimit":200000,"monthlyLimit":6000000}""").andExpect(status().isOk());

		update("""
				{"dailyLimit":null,"monthlyLimit":6000000}""")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.dailyLimit").value(nullValue()))
				.andExpect(jsonPath("$.monthlyLimit").value(6000000));

		mvc.perform(get(URL))
				.andExpect(jsonPath("$.dailyLimit").value(nullValue()))
				.andExpect(jsonPath("$.monthlyLimit").value(6000000));
	}

	@Test
	void zeroRejected() throws Exception {
		update("""
				{"dailyLimit":0,"monthlyLimit":null}""")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("Dữ liệu không hợp lệ"))
				.andExpect(jsonPath("$.fieldErrors.dailyLimit").value("Ngân sách phải lớn hơn 0"));
	}

	@Test
	void negativeMonthlyRejected() throws Exception {
		update("""
				{"dailyLimit":null,"monthlyLimit":-5}""")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.monthlyLimit").value("Ngân sách phải lớn hơn 0"));
	}

	@Test
	void tooLargeRejected() throws Exception {
		update("""
				{"dailyLimit":1000000000001,"monthlyLimit":null}""")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.dailyLimit").value("Ngân sách tối đa 1.000.000.000.000đ"));
	}

	@Test
	void maximumAccepted() throws Exception {
		update("""
				{"dailyLimit":1000000000000,"monthlyLimit":1000000000000}""")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.dailyLimit").value(1000000000000L));
	}

	private ResultActions update(String json) throws Exception {
		return mvc.perform(put(URL).contentType(MediaType.APPLICATION_JSON).content(json));
	}

}
