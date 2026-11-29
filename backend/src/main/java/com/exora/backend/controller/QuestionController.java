package com.exora.backend.controller;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.exora.backend.entity.Question;
import com.exora.backend.service.QuestionService;

import jakarta.persistence.EntityNotFoundException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@RestController
@RequestMapping("/api/exams/{examId}/questions")
public class QuestionController {

    private final QuestionService questionService;

    public QuestionController(QuestionService questionService) {
        this.questionService = questionService;
    }

    @PostMapping
    public ResponseEntity<QuestionResponse> createQuestion(
        @PathVariable UUID examId,
        @Valid @RequestBody CreateQuestionRequest request
    ) {
        Question createdQuestion = questionService.createQuestion(
            examId,
            request.questionType(),
            request.questionText(),
            request.choiceA(),
            request.choiceB(),
            request.choiceC(),
            request.choiceD(),
            request.correctChoice(),
            request.modelAnswer(),
            request.gradingGuidelines(),
            request.points(),
            request.questionOrder()
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(QuestionResponse.from(createdQuestion));
    }

    @GetMapping
    public ResponseEntity<List<QuestionResponse>> getQuestionsByExamId(@PathVariable UUID examId) {
        List<QuestionResponse> questions = questionService.getQuestionsByExamId(examId)
            .stream()
            .map(QuestionResponse::from)
            .toList();
        return ResponseEntity.ok(questions);
    }

    @ExceptionHandler(EntityNotFoundException.class)
    public ResponseEntity<Map<String, String>> handleEntityNotFound(EntityNotFoundException ex) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
            .body(Map.of("message", ex.getMessage()));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleIllegalArgument(IllegalArgumentException ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
            .body(Map.of("message", ex.getMessage()));
    }

    public record CreateQuestionRequest(
        @NotNull
        Question.QuestionType questionType,

        @NotBlank
        @Size(max = 2000)
        String questionText,

        @Size(max = 500)
        String choiceA,

        @Size(max = 500)
        String choiceB,

        @Size(max = 500)
        String choiceC,

        @Size(max = 500)
        String choiceD,

        Question.Choice correctChoice,

        @Size(max = 10000)
        String modelAnswer,

        @Size(max = 10000)
        String gradingGuidelines,

        @NotNull
        @Min(1)
        @Max(100)
        Integer points,

        @NotNull
        @Min(1)
        Integer questionOrder
    ) {
    }

    public record QuestionResponse(
        UUID id,
        UUID examId,
        Question.QuestionType questionType,
        String questionText,
        String choiceA,
        String choiceB,
        String choiceC,
        String choiceD,
        Question.Choice correctChoice,
        String modelAnswer,
        String gradingGuidelines,
        Integer points,
        Integer questionOrder
    ) {
        public static QuestionResponse from(Question question) {
            return new QuestionResponse(
                question.getId(),
                question.getExam().getId(),
                question.getQuestionType(),
                question.getQuestionText(),
                question.getChoiceA(),
                question.getChoiceB(),
                question.getChoiceC(),
                question.getChoiceD(),
                question.getCorrectChoice(),
                question.getModelAnswer(),
                question.getGradingGuidelines(),
                question.getPoints(),
                question.getQuestionOrder()
            );
        }
    }
}