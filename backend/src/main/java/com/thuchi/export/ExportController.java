package com.thuchi.export;

import java.time.LocalDate;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.thuchi.summary.Period;

@RestController
@RequestMapping("/api/v1/export")
public class ExportController {

	static final MediaType XLSX = MediaType
			.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");

	private final ExcelExportService service;

	ExportController(ExcelExportService service) {
		this.service = service;
	}

	@GetMapping
	ResponseEntity<byte[]> export(@RequestParam Period period,
			@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
		byte[] workbook = service.export(period, date);
		ContentDisposition disposition = ContentDisposition.attachment().filename(service.fileName(period, date))
				.build();
		return ResponseEntity.ok().contentType(XLSX).header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
				.body(workbook);
	}

}
