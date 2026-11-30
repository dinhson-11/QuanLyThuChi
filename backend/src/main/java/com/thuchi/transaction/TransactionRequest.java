package com.thuchi.transaction;

import java.time.LocalDate;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record TransactionRequest(
		@NotNull(message = "Nhập số tiền") @Min(value = 1, message = TransactionRequest.AMOUNT_RANGE) @Max(
				value = 1_000_000_000_000L, message = TransactionRequest.AMOUNT_RANGE) Long amount,
		@NotNull(message = "Chọn chủ đề") Long categoryId,
		@NotNull(message = "Chọn ngày") LocalDate date,
		@Size(max = 500, message = "Mô tả tối đa 500 ký tự") String description) {

	static final String AMOUNT_RANGE = "Số tiền phải từ 1đ đến 1.000.000.000.000đ";

}
