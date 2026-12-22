package com.exora.backend.service;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.exora.backend.entity.Exam;
import com.exora.backend.repository.ExamRepository;
import com.exora.backend.repository.QuestionRepository;

@Service
@Transactional(readOnly = true)
public class ExamService {

    private final ExamRepository examRepository;
    private final QuestionRepository questionRepository;

    public ExamService(
            ExamRepository examRepository,
            QuestionRepository questionRepository) {
        this.examRepository = examRepository;
        this.questionRepository = questionRepository;
    }

    // Four-argument method: teacher-selected attempt limit
    @Transactional
    public Exam createExam(
            String title,
            String description,
            Integer durationMinutes,
            Integer attemptLimit) {

        Exam exam = new Exam(
                title,
                description,
                durationMinutes,
                attemptLimit
        );

        return examRepository.save(exam);
    }

    // Three-argument method: defaults to one attempt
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

    public List<Exam> getPublishedExams() {
        return examRepository.findByStatusOrderByCreatedAtDesc(
                Exam.Status.PUBLISHED
        );
    }

    @Transactional
    public Exam publishExam(UUID examId) {

        Exam exam = examRepository.findById(examId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Exam not found."
                        ));

        if (exam.getStatus() != Exam.Status.DRAFT) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Only draft exams can be published."
            );
        }

        if (!questionRepository.existsByExam_Id(examId)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cannot publish an exam without questions."
            );
        }

        exam.publish();

        return examRepository.save(exam);
    }
}

