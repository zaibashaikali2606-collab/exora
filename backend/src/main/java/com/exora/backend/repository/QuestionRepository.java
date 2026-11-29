package com.exora.backend.repository;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.exora.backend.entity.Question;

public interface QuestionRepository extends JpaRepository<Question, UUID> {

    List<Question> findByExamIdOrderByQuestionOrderAsc(UUID examId);
    boolean existsByExam_Id(UUID examId);
}