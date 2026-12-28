package com.exora.backend.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import com.exora.backend.entity.Exam;

public interface ExamRepository extends JpaRepository<Exam, UUID> {

    List<Exam> findByStatusOrderByCreatedAtDesc(Exam.Status status);

    List<Exam> findByTeacher_IdOrderByCreatedAtDesc(Long teacherId);

    List<Exam> findByTeacher_IdAndStatusOrderByCreatedAtDesc(
            Long teacherId,
            Exam.Status status
    );

    Optional<Exam> findByIdAndTeacher_Id(UUID examId, Long teacherId);
    List<Exam> findByTeacherIsNullOrderByCreatedAtDesc();
    @EntityGraph(attributePaths = {"teacher"})
    List<Exam> findAllByOrderByCreatedAtDesc();
}