package com.exora.backend.controller;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.exora.backend.entity.ExamAttempt;
import com.exora.backend.entity.Question;
import com.exora.backend.entity.StudentAnswer;
import com.exora.backend.repository.ExamAttemptRepository;
import com.exora.backend.repository.StudentAnswerRepository;
import com.exora.backend.repository.QuestionRepository;
import com.exora.backend.service.AuthService;
import com.exora.backend.service.ExamAttemptService;

@RestController
@RequestMapping("/api/student")
public class ExamAttemptController {

    private final ExamAttemptService attemptService;
    private final ExamAttemptRepository attemptRepository;
    private final StudentAnswerRepository answerRepository;
    private final QuestionRepository questionRepository;

    public ExamAttemptController(
            ExamAttemptService attemptService,
            ExamAttemptRepository attemptRepository,
            StudentAnswerRepository answerRepository,
            QuestionRepository questionRepository) {
        this.attemptService = attemptService;
        this.attemptRepository = attemptRepository;
        this.answerRepository = answerRepository;
        this.questionRepository = questionRepository;
    }

    private Long getStudentId(Authentication authentication) {
        if (authentication == null
                || !(authentication.getPrincipal()
                instanceof AuthService.AuthenticatedUser user)) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Please log in as a student."
            );
        }

        return user.getId();
    }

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

    @GetMapping("/exams/{examId}/attempts/active")
    public AttemptResponse getActiveAttempt(
            @PathVariable UUID examId,
            Authentication authentication) {

        ExamAttempt attempt = attemptService.findActiveAttempt(
                examId,
                getStudentId(authentication)
        ).orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "No active attempt found for this exam."
        ));

        return toAttemptResponse(attempt);
    }

    @GetMapping("/attempts/results")
    @Transactional(readOnly = true)
    public List<StudentResultResponse> getMyResults(
            Authentication authentication) {

        Long studentId = getStudentId(authentication);

        return attemptRepository
                .findByStudent_IdOrderByStartedAtDesc(studentId)
                .stream()
                .filter(attempt ->
                        attempt.getStatus() != ExamAttempt.Status.IN_PROGRESS)
                .map(attempt -> {

                    boolean gradingPending =
                            hasPendingDescriptiveGrades(attempt);

                    boolean resultsFinalized =
                            attempt.isResultsFinalized();

                    List<StudentAnswer> answers =
                            answerRepository.findByAttempt_Id(attempt.getId());

                    int mcqMarksObtained = answers.stream()
                            .filter(answer ->
                                    answer.getQuestion().getQuestionType()
                                            == Question.QuestionType.MCQ)
                            .mapToInt(answer ->
                                    answer.getAwardedPoints() == null
                                            ? 0
                                            : answer.getAwardedPoints())
                            .sum();

                    int mcqTotalMarks = questionRepository
                            .findByExamIdOrderByQuestionOrderAsc(
                                    attempt.getExam().getId())
                            .stream()
                            .filter(question ->
                                    question.getQuestionType()
                                            == Question.QuestionType.MCQ)
                            .mapToInt(Question::getPoints)
                            .sum();

                    return new StudentResultResponse(
                            attempt.getId(),
                            attempt.getExam().getTitle(),
                            attempt.getStatus().name(),
                            attempt.getSubmittedAt(),
                            resultsFinalized
                                    ? attempt.getMarksObtained()
                                    : null,
                            attempt.getTotalMarks(),
                            mcqMarksObtained,
                            mcqTotalMarks,
                            gradingPending,
                            resultsFinalized,
                            attempt.getResultsFinalizedAt()
                    );
                })
                .toList();
    }

    private boolean hasPendingDescriptiveGrades(ExamAttempt attempt) {
        return answerRepository.findByAttempt_Id(attempt.getId())
                .stream()
                .anyMatch(answer ->
                        answer.getQuestion().getQuestionType()
                                == Question.QuestionType.DESCRIPTIVE
                        && answer.getAnswerText() != null
                        && !answer.getAnswerText().isBlank()
                        && !answer.isTeacherReviewed()
                );
    }

    @GetMapping("/attempts/{attemptId}/questions")
    public List<StudentExamController.StudentQuestionResponse>
            getAttemptQuestions(
                    @PathVariable UUID attemptId,
                    Authentication authentication) {

        return attemptService
                .getQuestionsForAttempt(
                        attemptId,
                        getStudentId(authentication)
                )
                .stream()
                .map(StudentExamController.StudentQuestionResponse::from)
                .toList();
    }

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

    private AttemptResponse toAttemptResponse(ExamAttempt attempt) {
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
    ) {
    }

    public record AnswerResponse(
            UUID answerId,
            UUID questionId,
            String message
    ) {
    }

    public record AttemptResponse(
            UUID attemptId,
            UUID examId,
            Instant startedAt,
            Instant expiresAt,
            Instant submittedAt,
            String status,
            Integer marksObtained,
            Integer totalMarks
    ) {
    }

    public record StudentResultResponse(
            UUID attemptId,
            String examTitle,
            String status,
            Instant submittedAt,
            Integer marksObtained,
            Integer totalMarks,
            Integer mcqMarksObtained,
            Integer mcqTotalMarks,
            boolean gradingPending,
            boolean resultsFinalized,
            Instant resultsFinalizedAt
    ) {
    }
}