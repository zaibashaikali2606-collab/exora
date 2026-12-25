package com.exora.backend.controller;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.exora.backend.entity.Exam;
import com.exora.backend.service.ExamService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

@RestController
@RequestMapping("/api/admin/exams")
public class AdminLegacyExamController {

    private final ExamService examService;

    public AdminLegacyExamController(ExamService examService) {
        this.examService = examService;
    }

    @GetMapping("/unassigned")
    public List<LegacyExamResponse> getUnassignedExams() {
        return examService.getUnassignedExams()
                .stream()
                .map(LegacyExamResponse::from)
                .toList();
    }

    @PatchMapping("/{examId}/owner")
    public ResponseEntity<LegacyExamResponse> assignExamOwner(
            @PathVariable UUID examId,
            @Valid @RequestBody AssignOwnerRequest request) {

        Exam assignedExam = examService.assignLegacyExamOwner(
                examId,
                request.teacherId()
        );

        return ResponseEntity.ok(LegacyExamResponse.from(assignedExam));
    }

    public record AssignOwnerRequest(
            @NotNull
            @Positive
            Long teacherId
    ) {
    }

    public record LegacyExamResponse(
            UUID id,
            String title,
            String description,
            String status,
            Instant createdAt,
            Long teacherId,
            String teacherName
    ) {
        public static LegacyExamResponse from(Exam exam) {
            return new LegacyExamResponse(
                    exam.getId(),
                    exam.getTitle(),
                    exam.getDescription(),
                    exam.getStatus().name(),
                    exam.getCreatedAt(),
                    exam.getTeacher() == null
                            ? null
                            : exam.getTeacher().getId(),
                    exam.getTeacher() == null
                            ? null
                            : exam.getTeacher().getFullName()
            );
        }
    }
}