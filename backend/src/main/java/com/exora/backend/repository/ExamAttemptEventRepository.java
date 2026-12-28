package com.exora.backend.repository;

import com.exora.backend.entity.ExamAttemptEvent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ExamAttemptEventRepository
        extends JpaRepository<ExamAttemptEvent, UUID> {

    List<ExamAttemptEvent> findByAttempt_IdOrderByOccurredAtAsc(UUID attemptId);

    long countByAttempt_Id(UUID attemptId);
}
