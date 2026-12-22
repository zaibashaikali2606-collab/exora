
package com.exora.backend.controller;

import java.util.List;
import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.exora.backend.service.ExamService;
import com.exora.backend.service.QuestionService;

@RestController
@RequestMapping("/api/student/exams")
public class StudentExamController {

    private final ExamService examService;
    private final QuestionService questionService;

    public StudentExamController(
            ExamService examService,
            QuestionService questionService) {
        this.examService = examService;
        this.questionService = questionService;
    }

    @GetMapping
    public List<PublishedExamResponse> getPublishedExams() {
        return examService.getPublishedExams()
                .stream()
                .map(exam -> new PublishedExamResponse(
                        exam.getId(),
                        exam.getTitle(),
                        exam.getDescription(),
                        exam.getDurationMinutes(),
                        exam.getStatus().name()
                ))
                .toList();
    }

    @GetMapping("/{examId}/questions")
    public List<StudentQuestionResponse> getExamQuestions(
            @PathVariable UUID examId) {

        return questionService.getPublishedExamQuestions(examId)
                .stream()
                .map(question -> new StudentQuestionResponse(
                        question.getId(),
                        question.getExam().getId(),
                        question.getQuestionType().name(),
                        question.getQuestionText(),
                        question.getChoiceA(),
                        question.getChoiceB(),
                        question.getChoiceC(),
                        question.getChoiceD(),
                        question.getPoints(),
                        question.getQuestionOrder()
                ))
                .toList();
    }

    public record PublishedExamResponse(
            UUID id,
            String title,
            String description,
            Integer durationMinutes,
            String status
    ) {}

    public record StudentQuestionResponse(
            UUID id,
            UUID examId,
            String questionType,
            String questionText,
            String choiceA,
            String choiceB,
            String choiceC,
            String choiceD,
            Integer points,
            Integer questionOrder
    ) {}
}
