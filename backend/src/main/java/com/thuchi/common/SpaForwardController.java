package com.thuchi.common;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * Cho phép tải lại trang hoặc mở thẳng các đường dẫn của React Router
 * ({@code /xem}, {@code /cai-dat}) khi ứng dụng chạy từ một file jar duy nhất.
 */
@Controller
public class SpaForwardController {

	@GetMapping({ "/xem", "/cai-dat" })
	String forwardToIndex() {
		return "forward:/index.html";
	}
}
