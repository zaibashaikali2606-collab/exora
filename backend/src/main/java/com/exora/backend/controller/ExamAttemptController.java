
package com.exora.backend.controller;

import java.time.Instant;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.exora.backend.entity.ExamAttempt;
import com.exora.backend.entity.StudentAnswer;
import com.exora.backend.service.AuthService;
import com.exora.backend.service.ExamAttemptService;

@RestController
@RequestMapping("/api/student")
public class ExamAttemptController {

    private final ExamAttemptService attemptService;

    public ExamAttemptController(
            ExamAttemptService attemptService) {

        this.attemptService = attemptService;
    }

    private Long getStudentId(Authentication authentication) {

        if (authentication == null
                || !(authentication.getPrincipal()
                instanceof AuthService.AuthenticatedUser user)) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Please log in as a student.");
        }

        return user.getId();
    }

    // Start an exam
    @PostMapping("/exams/{examId}/attempts")
    public AttemptResponse startAttempt(
            @PathVariable UUID examId,
            Authentication authentication) {

        ExamAttempt attempt = attemptService.startAttempt(
                examId,
                getStudentId(authentication)
        );

        return toAttemptResponse(attempt);
    }

    // Retrieve an existing active attempt
    @GetMapping("/exams/{examId}/attempts/active")
    public AttemptResponse getActiveAttempt(
            @PathVariable UUID examId,
            Authentication authentication) {

        ExamAttempt attempt = attemptService.findActiveAttempt(
                examId,
                getStudentId(authentication)
        ).orElseThrow(() ->
                new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "No active attempt found for this exam."
                )
        );

        return toAttemptResponse(attempt);
    }

    // Save an answer
    @PostMapping("/attempts/{attemptId}/answers")
    public AnswerResponse saveAnswer(
            @PathVariable UUID attemptId,
            @RequestBody SaveAnswerRequest request,
            Authentication authentication) {

        StudentAnswer answer = attemptService.saveAnswer(
                attemptId,
                getStudentId(authentication),
                request.questionId(),
                request.selectedChoice(),
                request.answerText()
        );

        return new AnswerResponse(
                answer.getId(),
                answer.getQuestion().getId(),
                "Answer saved successfully."
        );
    }

    // Submit an exam
    @PostMapping("/attempts/{attemptId}/submit")
    public AttemptResponse submitAttempt(
            @PathVariable UUID attemptId,
            Authentication authentication) {

        ExamAttempt attempt = attemptService.submitAttempt(
                attemptId,
                getStudentId(authentication)
        );

        return toAttemptResponse(attempt);
    }

    private AttemptResponse toAttemptResponse(
            ExamAttempt attempt) {

        return new AttemptResponse(
                attempt.getId(),
                attempt.getExam().getId(),
                attempt.getStartedAt(),
                attempt.getExpiresAt(),
                attempt.getSubmittedAt(),
                attempt.getStatus().name(),
                attempt.getMarksObtained(),
                attempt.getTotalMarks()
        );
    }

    public record SaveAnswerRequest(
            UUID questionId,
            String selectedChoice,
            String answerText
    ) {}

    public record AnswerResponse(
            UUID answerId,
            UUID questionId,
            String message
    ) {}

    public record AttemptResponse(
            UUID attemptId,
            UUID examId,
            Instant startedAt,
            Instant expiresAt,
            Instant submittedAt,
            String status,
            Integer marksObtained,
            Integer totalMarks
    ) {}
}
