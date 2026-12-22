package com.exora.backend.repository;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.exora.backend.entity.StudentAnswer;

public interface StudentAnswerRepository
        extends JpaRepository<StudentAnswer, UUID> {

    List<StudentAnswer> findByAttempt_Id(UUID attemptId);

    void deleteByAttempt_Id(UUID attemptId);
}