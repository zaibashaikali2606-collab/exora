package com.exora.backend.service;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Optional;
import java.util.UUID;
import java.security.SecureRandom;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.exora.backend.entity.Exam;
import com.exora.backend.entity.ExamAttempt;
import com.exora.backend.entity.ExamAttemptQuestion;
import com.exora.backend.entity.Question;
import com.exora.backend.entity.StudentAnswer;
import com.exora.backend.entity.User;
import com.exora.backend.enums.Role;
import com.exora.backend.repository.ExamAttemptRepository;
import com.exora.backend.repository.ExamAttemptQuestionRepository;
import com.exora.backend.repository.ExamRepository;
import com.exora.backend.repository.QuestionRepository;
import com.exora.backend.repository.StudentAnswerRepository;
import com.exora.backend.repository.UserRepository;

@Service
public class ExamAttemptService {

    private final ExamAttemptRepository attemptRepository;
    private final ExamAttemptQuestionRepository attemptQuestionRepository;
    private final ExamRepository examRepository;
    private final UserRepository userRepository;
    private final QuestionRepository questionRepository;
    private final StudentAnswerRepository answerRepository;
    private final ClassroomService classroomService;

    public ExamAttemptService(
            ExamAttemptRepository attemptRepository,
            ExamAttemptQuestionRepository attemptQuestionRepository,
            ExamRepository examRepository,
            UserRepository userRepository,
            QuestionRepository questionRepository,
            StudentAnswerRepository answerRepository,
            ClassroomService classroomService) {

        this.attemptRepository = attemptRepository;
        this.attemptQuestionRepository = attemptQuestionRepository;
        this.examRepository = examRepository;
        this.userRepository = userRepository;
        this.questionRepository = questionRepository;
        this.answerRepository = answerRepository;
        this.classroomService = classroomService;
    }

    @Transactional
    public ExamAttempt startAttempt(UUID examId, Long studentId) {
        User student = userRepository.findById(studentId)
                .orElseThrow(() ->
                        new IllegalArgumentException("Student not found."));

        if (student.getRole() != Role.STUDENT) {
            throw new IllegalArgumentException(
                    "Only students can start exams.");
        }

        Exam exam = examRepository.findById(examId)
                .orElseThrow(() ->
                        new IllegalArgumentException("Exam not found."));

        if (exam.getStatus() != Exam.Status.PUBLISHED) {
            throw new IllegalArgumentException(
                    "This exam is not available.");
        }

        classroomService.requireStudentAssignment(studentId, examId);

        Optional<ExamAttempt> activeAttempt =
                attemptRepository
                        .findFirstByStudent_IdAndExam_IdAndStatusOrderByStartedAtDesc(
                                studentId,
                                examId,
                                ExamAttempt.Status.IN_PROGRESS
                        );

        if (activeAttempt.isPresent()) {
            ExamAttempt existingAttempt = activeAttempt.get();

            ensureQuestionOrder(existingAttempt);
            if (Instant.now().isBefore(existingAttempt.getExpiresAt())) {
                return existingAttempt;
            }

            submitAttempt(existingAttempt.getId(), studentId);
        }

        Instant now = Instant.now();

        if (exam.getAvailableFrom() != null
                && now.isBefore(exam.getAvailableFrom())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "This exam is not open yet."
            );
        }

        if (exam.getAvailableUntil() != null
                && !now.isBefore(exam.getAvailableUntil())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "The deadline to start this exam has passed."
            );
        }

        long attemptsUsed =
                attemptRepository.countByStudent_IdAndExam_Id(
                        studentId,
                        examId
                );

        int attemptLimit = exam.getAttemptLimit() == null
                ? 1
                : exam.getAttemptLimit();

        if (attemptsUsed >= attemptLimit) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You have used all " + attemptLimit
                            + " allowed attempts for this exam."
            );
        }

        Instant startedAt = Instant.now();
        Instant expiresAt = startedAt.plus(
                exam.getDurationMinutes(),
                ChronoUnit.MINUTES
        );

        ExamAttempt attempt = new ExamAttempt(
                student,
                exam,
                startedAt,
                expiresAt
        );

        ExamAttempt savedAttempt = attemptRepository.save(attempt);
        ensureQuestionOrder(savedAttempt);
        return savedAttempt;
    }

    @Transactional
    public Optional<ExamAttempt> findActiveAttempt(
            UUID examId,
            Long studentId) {

        classroomService.requireStudentAssignment(studentId, examId);

        Optional<ExamAttempt> activeAttempt =
                attemptRepository
                        .findFirstByStudent_IdAndExam_IdAndStatusOrderByStartedAtDesc(
                                studentId,
                                examId,
                                ExamAttempt.Status.IN_PROGRESS
                        );

        if (activeAttempt.isEmpty()) {
            return Optional.empty();
        }

        ExamAttempt attempt = activeAttempt.get();
        ensureQuestionOrder(attempt);

        if (!Instant.now().isBefore(attempt.getExpiresAt())) {
            return Optional.of(
                    submitAttempt(attempt.getId(), studentId)
            );
        }

        return activeAttempt;
    }

    @Transactional
    public java.util.List<Question> getQuestionsForAttempt(
            UUID attemptId,
            Long studentId) {

        ExamAttempt attempt = attemptRepository
                .findByIdAndStudent_Id(attemptId, studentId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Exam attempt not found."));

        classroomService.requireStudentAssignment(
                studentId,
                attempt.getExam().getId()
        );

        ensureQuestionOrder(attempt);

        return attemptQuestionRepository
                .findByAttempt_IdOrderByDisplayOrderAsc(attemptId)
                .stream()
                .map(ExamAttemptQuestion::getQuestion)
                .toList();
    }

    private void ensureQuestionOrder(ExamAttempt attempt) {
        if (attemptQuestionRepository.existsByAttempt_Id(
                attempt.getId())) {
            return;
        }

        var questions = new ArrayList<>(
                questionRepository.findByExamIdOrderByQuestionOrderAsc(
                        attempt.getExam().getId()));

        Collections.shuffle(questions, new SecureRandom());

        var attemptQuestions = new ArrayList<ExamAttemptQuestion>();

        for (int i = 0; i < questions.size(); i++) {
            attemptQuestions.add(
                    new ExamAttemptQuestion(
                            attempt,
                            questions.get(i),
                            i + 1
                    )
            );
        }

        attemptQuestionRepository.saveAll(attemptQuestions);
    }

    @Transactional
    public StudentAnswer saveAnswer(
            UUID attemptId,
            Long studentId,
            UUID questionId,
            String selectedChoice,
            String answerText) {

        ExamAttempt attempt = attemptRepository
                .findByIdAndStudent_Id(attemptId, studentId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Exam attempt not found."));

        classroomService.requireStudentAssignment(
                studentId,
                attempt.getExam().getId()
        );

        if (attempt.getStatus() != ExamAttempt.Status.IN_PROGRESS) {
            throw new IllegalStateException(
                    "This exam attempt is already completed.");
        }

        if (!Instant.now().isBefore(attempt.getExpiresAt())) {
            throw new IllegalStateException(
                    "The exam time has expired.");
        }

        Question question = questionRepository.findById(questionId)
                .orElseThrow(() ->
                        new IllegalArgumentException("Question not found."));

        if (!question.getExam().getId().equals(
                attempt.getExam().getId())) {
            throw new IllegalArgumentException(
                    "This question does not belong to this exam.");
        }

        if (question.getQuestionType() == Question.QuestionType.MCQ) {
            if (selectedChoice == null) {
                throw new IllegalArgumentException(
                        "Please select an MCQ answer.");
            }

            selectedChoice = selectedChoice.trim().toUpperCase();

            if (!selectedChoice.matches("[A-D]")) {
                throw new IllegalArgumentException("Invalid MCQ option.");
            }

            boolean optionExists = switch (selectedChoice) {
                case "A" -> question.getChoiceA() != null;
                case "B" -> question.getChoiceB() != null;
                case "C" -> question.getChoiceC() != null;
                case "D" -> question.getChoiceD() != null;
                default -> false;
            };

            if (!optionExists) {
                throw new IllegalArgumentException(
                        "This answer option is not available.");
            }

            answerText = null;
        } else {
            if (answerText == null || answerText.isBlank()) {
                throw new IllegalArgumentException(
                        "Please enter your descriptive answer.");
            }

            if (answerText.length() > 10000) {
                throw new IllegalArgumentException(
                        "Your answer is too long.");
            }

            selectedChoice = null;
        }

        var existingAnswers =
                answerRepository.findByAttempt_Id(attemptId);

        StudentAnswer answer = existingAnswers.stream()
                .filter(existing ->
                        existing.getQuestion().getId().equals(questionId))
                .findFirst()
                .orElse(null);

        if (answer == null) {
            answer = new StudentAnswer(
                    attempt,
                    question,
                    selectedChoice,
                    answerText
            );
        } else {
            answer.updateAnswer(selectedChoice, answerText);
        }

        return answerRepository.save(answer);
    }

    @Transactional
    public ExamAttempt submitAttempt(
            UUID attemptId,
            Long studentId) {

        ExamAttempt attempt = attemptRepository
                .findByIdAndStudent_Id(attemptId, studentId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Exam attempt not found."));

        classroomService.requireStudentAssignment(
                studentId,
                attempt.getExam().getId()
        );

        if (attempt.getStatus() != ExamAttempt.Status.IN_PROGRESS) {
            throw new IllegalStateException(
                    "This exam attempt has already been completed.");
        }

        Instant now = Instant.now();

        ExamAttempt.Status finalStatus =
                now.isBefore(attempt.getExpiresAt())
                        ? ExamAttempt.Status.SUBMITTED
                        : ExamAttempt.Status.TIME_EXPIRED;

        var questions = questionRepository
                .findByExamIdOrderByQuestionOrderAsc(
                        attempt.getExam().getId());

        var answers = answerRepository.findByAttempt_Id(attemptId);

        int totalMarks = 0;
        int marksObtained = 0;

        for (Question question : questions) {
            totalMarks += question.getPoints();

            StudentAnswer answer = answers.stream()
                    .filter(item -> item.getQuestion()
                            .getId().equals(question.getId()))
                    .findFirst()
                    .orElse(null);

            if (answer == null) {
                continue;
            }

            if (question.getQuestionType()
                    == Question.QuestionType.MCQ) {

                boolean correct = question.getCorrectChoice() != null
                        && question.getCorrectChoice().name()
                                .equals(answer.getSelectedChoice());

                int awarded = correct ? question.getPoints() : 0;
                answer.setAwardedPoints(awarded);
                marksObtained += awarded;
            } else {
                // Descriptive answers await AI evaluation.
                answer.setAwardedPoints(0);
            }
        }

        attempt.submit(
                now,
                finalStatus,
                marksObtained,
                totalMarks
        );

        return attemptRepository.save(attempt);
    }
}