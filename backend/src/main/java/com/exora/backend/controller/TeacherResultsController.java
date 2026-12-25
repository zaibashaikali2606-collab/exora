package com.exora.backend.controller;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.exora.backend.entity.Exam;
import com.exora.backend.entity.ExamAttempt;
import com.exora.backend.entity.Question;
import com.exora.backend.entity.StudentAnswer;
import com.exora.backend.repository.ExamAttemptRepository;
import com.exora.backend.repository.ExamRepository;
import com.exora.backend.repository.QuestionRepository;
import com.exora.backend.repository.StudentAnswerRepository;
import com.exora.backend.service.AuthService;

@RestController
@RequestMapping("/api/teacher")
@Transactional(readOnly = true)
public class TeacherResultsController {

    private final ExamRepository examRepository;
    private final ExamAttemptRepository attemptRepository;
    private final QuestionRepository questionRepository;
    private final StudentAnswerRepository answerRepository;

    public TeacherResultsController(
            ExamRepository examRepository,
            ExamAttemptRepository attemptRepository,
            QuestionRepository questionRepository,
            StudentAnswerRepository answerRepository) {
        this.examRepository = examRepository;
        this.attemptRepository = attemptRepository;
        this.questionRepository = questionRepository;
        this.answerRepository = answerRepository;
    }

    @GetMapping("/exams/{examId}/attempts")
    public List<AttemptSummaryResponse> getExamAttempts(
            @PathVariable UUID examId,
            Authentication authentication) {

        Long teacherId = getTeacherId(authentication);
        Exam exam = getOwnedExam(examId, teacherId);

        return attemptRepository
                .findByExam_IdOrderByStartedAtDesc(examId)
                .stream()
                .map(attempt -> toAttemptSummary(attempt, exam))
                .toList();
    }

    @GetMapping("/attempts/{attemptId}/answers")
    public AttemptAnswersResponse getAttemptAnswers(
            @PathVariable UUID attemptId,
            Authentication authentication) {

        Long teacherId = getTeacherId(authentication);

        ExamAttempt attempt = attemptRepository.findById(attemptId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Exam attempt not found."
                ));

        Exam exam = getOwnedExam(attempt.getExam().getId(), teacherId);

        Map<UUID, StudentAnswer> answersByQuestionId = answerRepository
                .findByAttempt_Id(attemptId)
                .stream()
                .collect(Collectors.toMap(
                        answer -> answer.getQuestion().getId(),
                        Function.identity()
                ));

        List<QuestionAnswerResponse> questionAnswers = questionRepository
                .findByExamIdOrderByQuestionOrderAsc(exam.getId())
                .stream()
                .map(question -> toQuestionAnswer(
                        question,
                        answersByQuestionId.get(question.getId())
                ))
                .toList();

        return new AttemptAnswersResponse(
                toAttemptSummary(attempt, exam),
                questionAnswers
        );
    }

    private Long getTeacherId(Authentication authentication) {
        if (authentication == null
                || !(authentication.getPrincipal()
                instanceof AuthService.AuthenticatedUser user)) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Please sign in as a teacher."
            );
        }

        return user.getId();
    }

    private Exam getOwnedExam(UUID examId, Long teacherId) {
        return examRepository.findByIdAndTeacher_Id(examId, teacherId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Exam not found."
                ));
    }

    private AttemptSummaryResponse toAttemptSummary(
            ExamAttempt attempt,
            Exam exam) {
        return new AttemptSummaryResponse(
                attempt.getId(),
                exam.getId(),
                exam.getTitle(),
                attempt.getStudent().getId(),
                attempt.getStudent().getFullName(),
                attempt.getStudent().getEmail(),
                attempt.getStatus().name(),
                attempt.getStartedAt(),
                attempt.getExpiresAt(),
                attempt.getSubmittedAt(),
                attempt.getMarksObtained(),
                attempt.getTotalMarks()
        );
    }

    private QuestionAnswerResponse toQuestionAnswer(
            Question question,
            StudentAnswer answer) {
        return new QuestionAnswerResponse(
                question.getId(),
                question.getQuestionOrder(),
                question.getQuestionType().name(),
                question.getQuestionText(),
                question.getChoiceA(),
                question.getChoiceB(),
                question.getChoiceC(),
                question.getChoiceD(),
                question.getCorrectChoice() == null
                        ? null
                        : question.getCorrectChoice().name(),
                question.getModelAnswer(),
                question.getPoints(),
                answer == null ? null : answer.getSelectedChoice(),
                answer == null ? null : answer.getAnswerText(),
                answer == null ? null : answer.getAwardedPoints()
        );
    }

    public record AttemptSummaryResponse(
            UUID attemptId,
            UUID examId,
            String examTitle,
            Long studentId,
            String studentName,
            String studentEmail,
            String status,
            Instant startedAt,
            Instant expiresAt,
            Instant submittedAt,
            Integer marksObtained,
            Integer totalMarks
    ) {
    }

    public record AttemptAnswersResponse(
            AttemptSummaryResponse attempt,
            List<QuestionAnswerResponse> answers
    ) {
    }

    public record QuestionAnswerResponse(
            UUID questionId,
            Integer questionOrder,
            String questionType,
            String questionText,
            String choiceA,
            String choiceB,
            String choiceC,
            String choiceD,
            String correctChoice,
            String modelAnswer,
            Integer points,
            String selectedChoice,
            String answerText,
            Integer awardedPoints
    ) {
    }
}