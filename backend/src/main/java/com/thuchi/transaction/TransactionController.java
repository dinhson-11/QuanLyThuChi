package com.thuchi.transaction;

import java.time.LocalDate;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/transactions")
public class TransactionController {

	private final TransactionService service;

	TransactionController(TransactionService service) {
		this.service = service;
	}

	@GetMapping
	List<TransactionDto> list(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
			@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
			@RequestParam(required = false) Long categoryId) {
		return service.list(from, to, categoryId);
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	SaveResult create(@Valid @RequestBody TransactionRequest request) {
		return service.create(request);
	}

	@PutMapping("/{id}")
	SaveResult update(@PathVariable long id, @Valid @RequestBody TransactionRequest request) {
		return service.update(id, request);
	}

	@DeleteMapping("/{id}")
	SaveResult delete(@PathVariable long id) {
		return service.delete(id);
	}

}
