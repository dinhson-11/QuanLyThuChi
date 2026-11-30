package com.thuchi.category;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CategoryRequest(
		@NotBlank(message = "Nhập tên chủ đề") @Size(max = 50, message = "Tên chủ đề tối đa 50 ký tự") String name,
		@Size(max = 16, message = "Biểu tượng tối đa 16 ký tự") String icon,
		@NotNull(message = "Chọn loại chủ đề") CategoryType type,
		@Min(value = 1, message = "Hạn mức phải lớn hơn 0") @Max(value = 1_000_000_000_000L,
				message = "Hạn mức quá lớn") Long monthlyLimit,
		boolean hidden) {
}
