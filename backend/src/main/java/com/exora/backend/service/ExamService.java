package com.exora.backend.service;

import com.exora.backend.entity.Exam;
import com.exora.backend.repository.ExamRepository;
import com.exora.backend.repository.QuestionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class ExamService {

    private final ExamRepository examRepository;
    private final QuestionRepository questionRepository;

    public ExamService(ExamRepository examRepository, QuestionRepository questionRepository) {
        this.examRepository = examRepository;
        this.questionRepository = questionRepository;
    }

    @Transactional
    public Exam createExam(String title, String description, Integer durationMinutes) {
        Exam exam = new Exam(title, description, durationMinutes);
        return examRepository.save(exam);
    }

    public List<Exam> getAllExams() {
        return examRepository.findAll();
    }

    @Transactional
    public Exam publishExam(UUID examId) {
        Exam exam = examRepository.findById(examId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Exam not found."));

        if (exam.getStatus() != Exam.Status.DRAFT) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only draft exams can be published.");
        }

        if (!questionRepository.existsByExam_Id(examId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot publish an exam without questions.");
        }

        exam.publish();
        return examRepository.save(exam);
    }
}
