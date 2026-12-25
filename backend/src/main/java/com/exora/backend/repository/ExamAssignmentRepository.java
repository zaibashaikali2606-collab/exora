package com.exora.backend.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.exora.backend.entity.Exam;
import com.exora.backend.entity.ExamAssignment;

public interface ExamAssignmentRepository
        extends JpaRepository<ExamAssignment, UUID> {

    boolean existsByClassroom_IdAndExam_Id(
            UUID classroomId,
            UUID examId
    );

    Optional<ExamAssignment> findByClassroom_IdAndExam_Id(
            UUID classroomId,
            UUID examId
    );

    List<ExamAssignment> findByClassroom_IdOrderByAssignedAtDesc(
            UUID classroomId
    );

    List<ExamAssignment> findByClassroom_IdInAndExam_StatusOrderByAssignedAtDesc(
            Collection<UUID> classroomIds,
            Exam.Status status
    );
    boolean existsByClassroom_IdInAndExam_Id(
        Collection<UUID> classroomIds,
        UUID examId
);
}