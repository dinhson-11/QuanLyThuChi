package com.thuchi.common;

import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestControllerAdvice
public class GlobalExceptionHandler {

	static final String INVALID_DATA = "Dữ liệu không hợp lệ";

	private static final Map<String, String> MISSING_PARAMETER = Map.of("from", "Thiếu ngày bắt đầu", "to",
			"Thiếu ngày kết thúc", "period", "Thiếu kỳ báo cáo", "date", "Thiếu ngày");

	private static final Map<String, String> INVALID_PARAMETER = Map.of("period",
			"Kỳ báo cáo phải là DAY, MONTH hoặc YEAR", "date", "Ngày không hợp lệ");

	@ExceptionHandler(MethodArgumentNotValidException.class)
	ResponseEntity<ApiError> handleValidation(MethodArgumentNotValidException ex) {
		Map<String, String> fieldErrors = new LinkedHashMap<>();
		ex.getBindingResult().getFieldErrors()
				.forEach(error -> fieldErrors.putIfAbsent(error.getField(), error.getDefaultMessage()));
		return ResponseEntity.badRequest().body(new ApiError(INVALID_DATA, fieldErrors));
	}

	@ExceptionHandler(HttpMessageNotReadableException.class)
	ResponseEntity<ApiError> handleUnreadable() {
		return ResponseEntity.badRequest().body(ApiError.of(INVALID_DATA));
	}

	@ExceptionHandler(MethodArgumentTypeMismatchException.class)
	ResponseEntity<ApiError> handleTypeMismatch(MethodArgumentTypeMismatchException ex) {
		String message = INVALID_PARAMETER.get(ex.getName());
		return ResponseEntity.badRequest()
				.body(message == null ? ApiError.of(INVALID_DATA) : new ApiError(INVALID_DATA, Map.of(ex.getName(), message)));
	}

	@ExceptionHandler(MissingServletRequestParameterException.class)
	ResponseEntity<ApiError> handleMissingParameter(MissingServletRequestParameterException ex) {
		String name = ex.getParameterName();
		String message = MISSING_PARAMETER.getOrDefault(name, "Thiếu tham số " + name);
		return ResponseEntity.badRequest().body(new ApiError(INVALID_DATA, Map.of(name, message)));
	}

	@ExceptionHandler(BadRequestException.class)
	ResponseEntity<ApiError> handleBadRequest(BadRequestException ex) {
		return ResponseEntity.badRequest().body(new ApiError(INVALID_DATA, Map.of(ex.getField(), ex.getMessage())));
	}

	@ExceptionHandler(NotFoundException.class)
	ResponseEntity<ApiError> handleNotFound(NotFoundException ex) {
		return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiError.of(ex.getMessage()));
	}

	@ExceptionHandler(ConflictException.class)
	ResponseEntity<ApiError> handleConflict(ConflictException ex) {
		return ResponseEntity.status(HttpStatus.CONFLICT).body(ApiError.of(ex.getMessage()));
	}

}
