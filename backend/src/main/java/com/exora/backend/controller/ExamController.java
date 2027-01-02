package com.exora.backend.controller;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.exora.backend.entity.Exam;
import com.exora.backend.service.AuthService;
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

    private AuthService.AuthenticatedUser getCurrentUser(
            Authentication authentication) {
        if (authentication == null
                || !(authentication.getPrincipal()
                instanceof AuthService.AuthenticatedUser user)) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Please sign in to manage exams."
            );
        }
        return user;
    }

    @PostMapping
    public ResponseEntity<ExamResponse> createExam(
            @Valid @RequestBody CreateExamRequest request,
            Authentication authentication) {

        AuthService.AuthenticatedUser user = getCurrentUser(authentication);

        if (request.availableFrom() == null || request.availableUntil() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Please provide both the exam opening and closing date/time."
            );
        }

        if (!request.availableUntil().isAfter(request.availableFrom())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "The exam closing time must be later than its opening time."
            );
        }

        Integer attemptLimit = request.attemptLimit() == null
                ? 1
                : request.attemptLimit();

        Exam createdExam = examService.createExam(
                request.title(),
                request.description(),
                request.durationMinutes(),
                attemptLimit,
                user.getId(),
                request.availableFrom(),
                request.availableUntil()
        );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ExamResponse.from(createdExam));
    }

    @GetMapping
    public ResponseEntity<List<ExamResponse>> getAllExams(
            Authentication authentication) {

        if (authentication == null || !authentication.isAuthenticated()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Please sign in to view exams."
            );
        }

        Object principal = authentication.getPrincipal();

        // Development HTTP Basic accounts have no database user ID.
        // They may authenticate, but cannot view another teacher's exams.
        if (!(principal instanceof AuthService.AuthenticatedUser)
                && principal instanceof UserDetails userDetails) {
            boolean isDevelopmentTeacher = userDetails.getAuthorities().stream()
                    .anyMatch(authority ->
                            "ROLE_TEACHER".equals(authority.getAuthority()));

            if (isDevelopmentTeacher) {
                return ResponseEntity.ok(List.of());
            }
        }

        AuthService.AuthenticatedUser user = getCurrentUser(authentication);

        List<ExamResponse> exams = examService
                .getExamsForUser(user.getId(), user.getRole())
                .stream()
                .map(ExamResponse::from)
                .toList();

        return ResponseEntity.ok(exams);
    }

    @PatchMapping("/{examId}/publish")
    public ResponseEntity<ExamResponse> publishExam(
            @PathVariable UUID examId,
            Authentication authentication) {

        AuthService.AuthenticatedUser user = getCurrentUser(authentication);

        Exam publishedExam = examService.publishExam(
                examId,
                user.getId(),
                user.getRole()
        );

        return ResponseEntity.ok(ExamResponse.from(publishedExam));
    }

    @PatchMapping("/{examId}/archive")
public ResponseEntity<ExamResponse> archiveExam(
        @PathVariable UUID examId,
        Authentication authentication) {

    AuthService.AuthenticatedUser user = getCurrentUser(authentication);

    Exam archivedExam = examService.archiveExam(
            examId,
            user.getId(),
            user.getRole()
    );

    return ResponseEntity.ok(ExamResponse.from(archivedExam));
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
            Integer attemptLimit,

            Instant availableFrom,

            Instant availableUntil
    ) {
    }

    public record ExamResponse(
            UUID id,
            String title,
            String description,
            Integer durationMinutes,
            Integer attemptLimit,
            Instant availableFrom,
            Instant availableUntil,
            String status,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static ExamResponse from(Exam exam) {
            return new ExamResponse(
                    exam.getId(),
                    exam.getTitle(),
                    exam.getDescription(),
                    exam.getDurationMinutes(),
                    exam.getAttemptLimit(),
                    exam.getAvailableFrom(),
                    exam.getAvailableUntil(),
                    exam.getStatus().name(),
                    exam.getCreatedAt(),
                    exam.getUpdatedAt()
            );
        }
    }
}