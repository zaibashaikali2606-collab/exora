package com.exora.backend.controller;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.exora.backend.entity.Exam;
import com.exora.backend.service.ExamService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@RestController
@RequestMapping("/api/exams")
public class ExamController {

    private final ExamService examService;

    public ExamController(ExamService examService) {
        this.examService = examService;
    }

    @PostMapping
    public ResponseEntity<Exam> createExam(
            @Valid @RequestBody CreateExamRequest request) {

        Integer attemptLimit = request.attemptLimit() == null
                ? 1
                : request.attemptLimit();

        Exam createdExam = examService.createExam(
                request.title(),
                request.description(),
                request.durationMinutes(),
                attemptLimit
        );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(createdExam);
    }

    @GetMapping
    public ResponseEntity<List<Exam>> getAllExams() {
        return ResponseEntity.ok(examService.getAllExams());
    }

    @PatchMapping("/{examId}/publish")
    public ResponseEntity<Exam> publishExam(
            @PathVariable UUID examId) {

        return ResponseEntity.ok(
                examService.publishExam(examId)
        );
    }

    public record CreateExamRequest(

            @NotBlank
            @Size(max = 150)
            String title,

            @Size(max = 1000)
            String description,

            @NotNull
            @Min(1)
            @Max(480)
            Integer durationMinutes,

            @Min(1)
            @Max(10)
            Integer attemptLimit

    ) {
    }
}

