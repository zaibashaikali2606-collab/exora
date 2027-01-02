package com.exora.backend.service;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.exora.backend.entity.Exam;
import com.exora.backend.entity.User;
import com.exora.backend.enums.Role;
import com.exora.backend.repository.ExamRepository;
import com.exora.backend.repository.QuestionRepository;
import com.exora.backend.repository.UserRepository;

@Service
@Transactional(readOnly = true)
public class ExamService {

    private final ExamRepository examRepository;
    private final QuestionRepository questionRepository;
    private final UserRepository userRepository;

    public ExamService(
            ExamRepository examRepository,
            QuestionRepository questionRepository,
            UserRepository userRepository) {
        this.examRepository = examRepository;
        this.questionRepository = questionRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public Exam createExam(
            String title,
            String description,
            Integer durationMinutes,
            Integer attemptLimit,
            Long ownerId,
            Instant availableFrom,
            Instant availableUntil) {

        User owner = userRepository.findById(ownerId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Teacher account not found."
                ));

        if (owner.getRole() != Role.TEACHER) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only teachers can create exams."
            );
        }

        Exam exam = new Exam(
                owner,
                title,
                description,
                durationMinutes,
                attemptLimit
        );

        if (availableFrom != null || availableUntil != null) {
            exam.setAvailabilityWindow(availableFrom, availableUntil);
        }
        return examRepository.save(exam);
    }

    // Backward-compatible method for existing callers.
    @Transactional
    public Exam createExam(
            String title,
            String description,
            Integer durationMinutes,
            Integer attemptLimit,
            Long ownerId) {
        return createExam(
                title, description, durationMinutes, attemptLimit,
                ownerId, null, null
        );
    }

    // Backward-compatible method for existing tests and callers.
    @Transactional
    public Exam createExam(
            String title,
            String description,
            Integer durationMinutes,
            Integer attemptLimit) {

        return examRepository.save(
                new Exam(title, description, durationMinutes, attemptLimit)
        );
    }

    // Defaults to one attempt.
    @Transactional
    public Exam createExam(
            String title,
            String description,
            Integer durationMinutes) {

        return createExam(title, description, durationMinutes, 1);
    }

    public List<Exam> getAllExams() {
        return examRepository.findAll();
   }
    public List<Exam> getAllExamsForAdmin() {
    return examRepository.findAllByOrderByCreatedAtDesc();
}

    public List<Exam> getUnassignedExams() {
        return examRepository.findByTeacherIsNullOrderByCreatedAtDesc();
    }

    @Transactional
    public Exam assignLegacyExamOwner(UUID examId, Long teacherId) {
        Exam exam = findExam(examId);

        if (exam.getTeacher() != null) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This exam already has an owner."
            );
        }

        User teacher = userRepository.findById(teacherId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Teacher account not found."
                ));

        if (teacher.getRole() != Role.TEACHER) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Choose a teacher account."
            );
        }

        exam.assignTeacher(teacher);
        return examRepository.save(exam);
    }

    public List<Exam> getExamsForUser(Long userId, Role role) {
        if (role == Role.ADMIN) {
            return examRepository.findAll();
        }

        if (role != Role.TEACHER) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only teachers and administrators can view these exams."
            );
        }

        return examRepository.findByTeacher_IdOrderByCreatedAtDesc(userId);
    }

    public List<Exam> getPublishedExams() {
        return examRepository.findByStatusOrderByCreatedAtDesc(
                Exam.Status.PUBLISHED
        );
    }

    @Transactional
    public Exam publishExam(UUID examId, Long userId, Role role) {
        Exam exam = findExam(examId);
        checkCanManage(exam, userId, role);
        return publishExamRecord(exam);
    }
    @Transactional
public Exam archiveExam(UUID examId, Long userId, Role role) {
    Exam exam = findExam(examId);
    checkCanManage(exam, userId, role);

    if (exam.getStatus() == Exam.Status.ARCHIVED) {
        throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Exam is already archived."
        );
    }

    exam.archive();
    return examRepository.save(exam);
}
    // Backward-compatible method for existing tests and callers.
    @Transactional
    public Exam publishExam(UUID examId) {
        return publishExamRecord(findExam(examId));
    }

    private Exam findExam(UUID examId) {
        return examRepository.findById(examId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Exam not found."
                ));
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
                    "You can manage only your own exams."
            );
        }
    }

    private Exam publishExamRecord(Exam exam) {
        if (exam.getStatus() != Exam.Status.DRAFT) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Only draft exams can be published."
            );
        }

        if (!questionRepository.existsByExam_Id(exam.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cannot publish an exam without questions."
            );
        }

        exam.publish();
        return examRepository.save(exam);
    }
}