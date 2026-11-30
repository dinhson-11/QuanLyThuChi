package com.thuchi.common;

import java.util.Map;

public record ApiError(String message, Map<String, String> fieldErrors) {

	public ApiError {
		fieldErrors = fieldErrors == null ? Map.of() : fieldErrors;
	}

	public static ApiError of(String message) {
		return new ApiError(message, Map.of());
	}

}
