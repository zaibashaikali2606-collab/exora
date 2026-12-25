package com.exora.backend.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.exora.backend.entity.ExamAttempt;

public interface ExamAttemptRepository
        extends JpaRepository<ExamAttempt, UUID> {

    Optional<ExamAttempt> findByIdAndStudent_Id(
            UUID id,
            Long studentId
    );

    List<ExamAttempt> findByStudent_IdOrderByStartedAtDesc(
            Long studentId
    );

    boolean existsByStudent_IdAndExam_IdAndStatus(
            Long studentId,
            UUID examId,
            ExamAttempt.Status status
    );

    Optional<ExamAttempt>
    findFirstByStudent_IdAndExam_IdAndStatusOrderByStartedAtDesc(
            Long studentId,
            UUID examId,
            ExamAttempt.Status status
    );

    long countByStudent_IdAndExam_Id(
            Long studentId,
            UUID examId
    );

    List<ExamAttempt> findByExam_IdOrderByStartedAtDesc(
            UUID examId
    );
}