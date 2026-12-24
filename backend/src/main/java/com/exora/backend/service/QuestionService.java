package com.exora.backend.service;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.exora.backend.entity.Exam;
import com.exora.backend.entity.Question;
import com.exora.backend.enums.Role;
import com.exora.backend.repository.ExamRepository;
import com.exora.backend.repository.QuestionRepository;

import jakarta.persistence.EntityNotFoundException;

@Service
@Transactional(readOnly = true)
public class QuestionService {

    private final QuestionRepository questionRepository;
    private final ExamRepository examRepository;

    public QuestionService(
            QuestionRepository questionRepository,
            ExamRepository examRepository) {
        this.questionRepository = questionRepository;
        this.examRepository = examRepository;
    }

    @Transactional
    public Question createQuestion(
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
            Integer questionOrder,
            Long userId,
            Role role) {

        Exam exam = findExam(examId);
        checkCanManage(exam, userId, role);

        return saveQuestion(
                exam,
                questionType,
                questionText,
                choiceA,
                choiceB,
                choiceC,
                choiceD,
                correctChoice,
                modelAnswer,
                gradingGuidelines,
                points,
                questionOrder
        );
    }

    // Backward-compatible method for existing tests and callers.
    @Transactional
    public Question createQuestion(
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
            Integer questionOrder) {

        return saveQuestion(
                findExam(examId),
                questionType,
                questionText,
                choiceA,
                choiceB,
                choiceC,
                choiceD,
                correctChoice,
                modelAnswer,
                gradingGuidelines,
                points,
                questionOrder
        );
    }

    private Question saveQuestion(
            Exam exam,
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
            Integer questionOrder) {

        validateQuestionTypeFields(
                questionType,
                choiceA,
                choiceB,
                choiceC,
                choiceD,
                correctChoice
        );

        Question question = new Question(
                exam,
                questionType,
                questionText,
                choiceA,
                choiceB,
                choiceC,
                choiceD,
                correctChoice,
                modelAnswer,
                gradingGuidelines,
                points,
                questionOrder
        );

        return questionRepository.save(question);
    }

    public List<Question> getQuestionsByExamId(UUID examId) {
        if (examId == null) {
            throw new IllegalArgumentException("Exam ID is required.");
        }
        return questionRepository.findByExamIdOrderByQuestionOrderAsc(examId);
    }

    public List<Question> getQuestionsByExamId(
            UUID examId,
            Long userId,
            Role role) {
        Exam exam = findExam(examId);
        checkCanManage(exam, userId, role);

        return questionRepository.findByExamIdOrderByQuestionOrderAsc(examId);
    }

    public List<Question> getPublishedExamQuestions(UUID examId) {
        Exam exam = findExam(examId);

        if (exam.getStatus() != Exam.Status.PUBLISHED) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "This exam is not available to students."
            );
        }

        return questionRepository.findByExamIdOrderByQuestionOrderAsc(examId);
    }

    private Exam findExam(UUID examId) {
        if (examId == null) {
            throw new IllegalArgumentException("Exam ID is required.");
        }

        return examRepository.findById(examId)
                .orElseThrow(() ->
                        new EntityNotFoundException("Exam not found: " + examId));
    }

    private void checkCanManage(Exam exam, Long userId, Role role) {
        if (role == Role.ADMIN) {
            return;
        }

        if (role != Role.TEACHER
                || exam.getTeacher() == null
                || !exam.getTeacher().getId().equals(userId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You can manage questions only for your own exams."
            );
        }
    }

    private void validateQuestionTypeFields(
            Question.QuestionType questionType,
            String choiceA,
            String choiceB,
            String choiceC,
            String choiceD,
            Question.Choice correctChoice) {

        if (questionType == null) {
            throw new IllegalArgumentException("Question type is required.");
        }

        if (questionType == Question.QuestionType.MCQ) {
            if (isBlank(choiceA)
                    || isBlank(choiceB)
                    || isBlank(choiceC)
                    || isBlank(choiceD)) {
                throw new IllegalArgumentException(
                        "MCQ questions require all four answer choices "
                                + "(A, B, C, and D) to be nonblank."
                );
            }

            if (correctChoice == null) {
                throw new IllegalArgumentException(
                        "MCQ questions require a correct choice."
                );
            }
        }
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}