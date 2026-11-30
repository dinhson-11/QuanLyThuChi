package com.thuchi.category;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class CategoryControllerTest {

	private static final String URL = "/api/v1/categories";

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcTemplate jdbc;

	@Test
	void listReturnsSeededCategories() throws Exception {
		mvc.perform(get(URL))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(12))
				.andExpect(jsonPath("$[0].name").value("Ăn uống"))
				.andExpect(jsonPath("$[0].type").value("EXPENSE"))
				.andExpect(jsonPath("$[0].sortOrder").value(1))
				.andExpect(jsonPath("$[0].transactionCount").value(0))
				.andExpect(jsonPath("$[8].name").value("Khác"))
				.andExpect(jsonPath("$[9].name").value("Lương"))
				.andExpect(jsonPath("$[9].type").value("INCOME"));
	}

	@Test
	void createAppendsToEndOfType() throws Exception {
		create("""
				{"name":"Cà phê","icon":"☕","type":"EXPENSE","monthlyLimit":500000,"hidden":false}""")
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.id").isNumber())
				.andExpect(jsonPath("$.name").value("Cà phê"))
				.andExpect(jsonPath("$.icon").value("☕"))
				.andExpect(jsonPath("$.type").value("EXPENSE"))
				.andExpect(jsonPath("$.sortOrder").value(10))
				.andExpect(jsonPath("$.hidden").value(false))
				.andExpect(jsonPath("$.monthlyLimit").value(500000))
				.andExpect(jsonPath("$.transactionCount").value(0));
	}

	@Test
	void createWithBlankIconUsesDefault() throws Exception {
		create("""
				{"name":"Cà phê","icon":"","type":"EXPENSE","hidden":false}""")
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.icon").value("📦"));
	}

	@Test
	void duplicateNameSameTypeIsRejectedCaseInsensitive() throws Exception {
		create("""
				{"name":"ăn uống","icon":"","type":"EXPENSE","hidden":false}""")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.name").value("Tên chủ đề đã tồn tại"));
	}

	@Test
	void duplicateNameIsComparedAfterTrim() throws Exception {
		create("""
				{"name":"  ĂN UỐNG  ","icon":"","type":"EXPENSE","hidden":false}""")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.name").value("Tên chủ đề đã tồn tại"));
	}

	@Test
	void sameNameDifferentTypeAllowed() throws Exception {
		create("""
				{"name":"Lãi","icon":"💹","type":"INCOME","hidden":false}""")
				.andExpect(status().isCreated());
		create("""
				{"name":"Lãi","icon":"💹","type":"EXPENSE","hidden":false}""")
				.andExpect(status().isCreated());
	}

	@Test
	void incomeCategoryCannotHaveLimit() throws Exception {
		create("""
				{"name":"Lãi","icon":"💹","type":"INCOME","monthlyLimit":1000000,"hidden":false}""")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.monthlyLimit").value("Chỉ chủ đề chi mới có hạn mức"));
	}

	@Test
	void validationMessagesAreVietnamese() throws Exception {
		create("""
				{"name":"","icon":"","type":"EXPENSE","hidden":false}""")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("Dữ liệu không hợp lệ"))
				.andExpect(jsonPath("$.fieldErrors.name").value("Nhập tên chủ đề"));
	}

	@Test
	void missingTypeAndBadLimitReportEachField() throws Exception {
		create("""
				{"name":"Cà phê","monthlyLimit":0,"hidden":false}""")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.type").value("Chọn loại chủ đề"))
				.andExpect(jsonPath("$.fieldErrors.monthlyLimit").value("Hạn mức phải lớn hơn 0"));
	}

	@Test
	void unreadableBodyIs400WithVietnameseMessage() throws Exception {
		create("""
				{"name":"Cà phê","icon":"","type":"KHONG_CO","hidden":false}""")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("Dữ liệu không hợp lệ"))
				.andExpect(jsonPath("$.fieldErrors").isEmpty());
	}

	@Test
	void hideAndUnhideViaPut() throws Exception {
		long id = idOf("Ăn uống", "EXPENSE");

		update(id, """
				{"name":"Ăn uống","icon":"🍜","type":"EXPENSE","hidden":true}""")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.hidden").value(true));
		mvc.perform(get(URL))
				.andExpect(jsonPath("$.length()").value(12))
				.andExpect(jsonPath("$[0].name").value("Ăn uống"))
				.andExpect(jsonPath("$[0].hidden").value(true));

		update(id, """
				{"name":"Ăn uống","icon":"🍜","type":"EXPENSE","hidden":false}""")
				.andExpect(status().isOk());
		mvc.perform(get(URL))
				.andExpect(jsonPath("$[0].hidden").value(false));
	}

	@Test
	void renamingToAnotherCategorysNameIsRejected() throws Exception {
		update(idOf("Đi lại", "EXPENSE"), """
				{"name":"ăn uống","icon":"🛵","type":"EXPENSE","hidden":false}""")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.name").value("Tên chủ đề đã tồn tại"));
	}

	@Test
	void changingTypeIntoATypeWithTheSameNameIsRejected() throws Exception {
		update(idOf("Khác", "EXPENSE"), """
				{"name":"Khác","icon":"📦","type":"INCOME","hidden":false}""")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.name").value("Tên chủ đề đã tồn tại"));
	}

	@Test
	void unusedCategoryCanChangeTypeAndMovesToEndOfNewType() throws Exception {
		update(idOf("Học tập", "EXPENSE"), """
				{"name":"Học tập","icon":"📚","type":"INCOME","hidden":false}""")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.type").value("INCOME"))
				.andExpect(jsonPath("$.sortOrder").value(4));
	}

	@Test
	void deleteUnusedCategory() throws Exception {
		long id = idOf("Thưởng", "INCOME");

		mvc.perform(delete(URL + "/" + id))
				.andExpect(status().isNoContent());

		mvc.perform(get(URL))
				.andExpect(jsonPath("$.length()").value(11))
				.andExpect(jsonPath("$[?(@.name == 'Thưởng')]").isEmpty());
	}

	@Test
	void deleteUsedCategoryIsConflict() throws Exception {
		long id = idOf("Ăn uống", "EXPENSE");
		insertTransaction(id);

		mvc.perform(delete(URL + "/" + id))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.message").value("Chủ đề đã có khoản ghi, chỉ có thể ẩn"))
				.andExpect(jsonPath("$.fieldErrors").isEmpty());

		mvc.perform(get(URL))
				.andExpect(jsonPath("$.length()").value(12))
				.andExpect(jsonPath("$[0].transactionCount").value(1));
	}

	@Test
	void changingTypeOfUsedCategoryRejected() throws Exception {
		long id = idOf("Ăn uống", "EXPENSE");
		insertTransaction(id);

		update(id, """
				{"name":"Ăn uống","icon":"🍜","type":"INCOME","hidden":false}""")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.type").value("Không thể đổi loại của chủ đề đã có khoản ghi"));
	}

	@Test
	void usedCategoryCanStillBeEditedWithoutChangingType() throws Exception {
		long id = idOf("Ăn uống", "EXPENSE");
		insertTransaction(id);

		update(id, """
				{"name":"Ăn ngoài","icon":"🍜","type":"EXPENSE","monthlyLimit":2000000,"hidden":false}""")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value("Ăn ngoài"))
				.andExpect(jsonPath("$.monthlyLimit").value(2000000))
				.andExpect(jsonPath("$.transactionCount").value(1));
	}

	@Test
	void unknownIdIs404() throws Exception {
		update(999999, """
				{"name":"Cà phê","icon":"☕","type":"EXPENSE","hidden":false}""")
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.message").value("Không tìm thấy chủ đề"))
				.andExpect(jsonPath("$.fieldErrors").isEmpty());

		mvc.perform(delete(URL + "/999999"))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.message").value("Không tìm thấy chủ đề"));
	}

	@Test
	void nonNumericIdIs400() throws Exception {
		mvc.perform(delete(URL + "/abc"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("Dữ liệu không hợp lệ"));
	}

	private ResultActions create(String json) throws Exception {
		return mvc.perform(post(URL).contentType(MediaType.APPLICATION_JSON).content(json));
	}

	private ResultActions update(long id, String json) throws Exception {
		return mvc.perform(put(URL + "/" + id).contentType(MediaType.APPLICATION_JSON).content(json));
	}

	private long idOf(String name, String type) {
		Long id = jdbc.queryForObject("select id from categories where name = ? and category_type = ?", Long.class,
				name, type);
		return id;
	}

	private void insertTransaction(long categoryId) {
		jdbc.update("""
				insert into transactions (amount, category_id, entry_date, created_at, updated_at)
				values (50000, ?, current_date, current_timestamp, current_timestamp)""", categoryId);
	}

}
