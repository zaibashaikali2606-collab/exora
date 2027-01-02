package com.exora.backend.repository;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.exora.backend.entity.ExamAttemptQuestion;

public interface ExamAttemptQuestionRepository
        extends JpaRepository<ExamAttemptQuestion, UUID> {

    List<ExamAttemptQuestion>
    findByAttempt_IdOrderByDisplayOrderAsc(UUID attemptId);

    boolean existsByAttempt_Id(UUID attemptId);
}
