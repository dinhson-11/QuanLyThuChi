package com.thuchi.budget;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/budget")
public class BudgetController {

	private final BudgetService service;

	BudgetController(BudgetService service) {
		this.service = service;
	}

	@GetMapping
	BudgetDto get() {
		return service.get();
	}

	@PutMapping
	BudgetDto update(@Valid @RequestBody BudgetDto request) {
		return service.update(request);
	}

}
