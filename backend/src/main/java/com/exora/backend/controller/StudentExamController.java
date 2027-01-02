package com.exora.backend.controller;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.exora.backend.entity.Exam;
import com.exora.backend.entity.Question;
import com.exora.backend.service.AuthService;
import com.exora.backend.service.ClassroomService;
import com.exora.backend.service.QuestionService;

@RestController
@RequestMapping("/api/student/exams")
public class StudentExamController {

    private final ClassroomService classroomService;
    private final QuestionService questionService;

    public StudentExamController(
            ClassroomService classroomService,
            QuestionService questionService) {
        this.classroomService = classroomService;
        this.questionService = questionService;
    }

    private AuthService.AuthenticatedUser getCurrentStudent(
            Authentication authentication) {
        if (authentication == null
                || !(authentication.getPrincipal()
                instanceof AuthService.AuthenticatedUser user)) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Please sign in as a student."
            );
        }
        return user;
    }

    @GetMapping
    public List<PublishedExamResponse> getPublishedExams(
            Authentication authentication) {
        AuthService.AuthenticatedUser student =
                getCurrentStudent(authentication);

        return classroomService
                .getPublishedExamsForStudent(student.getId())
                .stream()
                .map(PublishedExamResponse::from)
                .toList();
    }
    @GetMapping("/classrooms/{classroomId}/exams")
public List<PublishedExamResponse> getClassroomExams(
        @PathVariable UUID classroomId,
        Authentication authentication) {

    AuthService.AuthenticatedUser student =
            getCurrentStudent(authentication);

    return classroomService
            .getPublishedExamsForStudentInClassroom(
                    student.getId(),
                    classroomId
            )
            .stream()
            .map(PublishedExamResponse::from)
            .toList();
}
    @GetMapping("/{examId}/questions")
    public List<StudentQuestionResponse> getExamQuestions(
            @PathVariable UUID examId,
            Authentication authentication) {
        AuthService.AuthenticatedUser student =
                getCurrentStudent(authentication);

        classroomService.requireStudentAssignment(
                student.getId(),
                examId
        );

        return questionService.getPublishedExamQuestions(examId)
                .stream()
                .map(StudentQuestionResponse::from)
                .toList();
    }

    public record PublishedExamResponse(
            UUID id,
            String title,
            String description,
            Integer durationMinutes,
            String status,
            java.time.Instant availableFrom,
            java.time.Instant availableUntil
    ) {
        public static PublishedExamResponse from(Exam exam) {
            return new PublishedExamResponse(
                    exam.getId(),
                    exam.getTitle(),
                    exam.getDescription(),
                    exam.getDurationMinutes(),
                    exam.getStatus().name(),
                    exam.getAvailableFrom(),
                    exam.getAvailableUntil()
            );
        }
    }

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
    ) {
        public static StudentQuestionResponse from(Question question) {
            return new StudentQuestionResponse(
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
            );
        }
    }
}