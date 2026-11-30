package com.thuchi.common;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

/**
 * The jar is built reproducibly, so every entry in it is stamped 1 Feb 1980. A browser that was sent that as
 * {@code Last-Modified}, with no {@code Cache-Control}, treats the file as fresh for years and keeps the old UI
 * after a rebuild, even on reload. The static files must be revalidated on every request instead.
 * {@code static/cache-probe.txt} is a test-only file standing in for index.html and the hashed assets.
 */
@SpringBootTest
@AutoConfigureMockMvc
class StaticResourceCachingTest {

	@Autowired
	MockMvc mvc;

	@Test
	void staticFilesMustBeRevalidatedAndCarryNoLastModified() throws Exception {
		mvc.perform(get("/cache-probe.txt"))
				.andExpect(status().isOk())
				.andExpect(content().string(containsString("probe")))
				.andExpect(header().string("Cache-Control", containsString("no-cache")))
				.andExpect(header().doesNotExist("Last-Modified"));
	}
}
