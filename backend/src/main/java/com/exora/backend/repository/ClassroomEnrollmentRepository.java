package com.exora.backend.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.exora.backend.entity.ClassroomEnrollment;

public interface ClassroomEnrollmentRepository
        extends JpaRepository<ClassroomEnrollment, UUID> {

    boolean existsByClassroom_IdAndStudent_Id(
            UUID classroomId,
            Long studentId
    );

    Optional<ClassroomEnrollment> findByClassroom_IdAndStudent_Id(
            UUID classroomId,
            Long studentId
    );

    List<ClassroomEnrollment> findByStudent_IdOrderByJoinedAtDesc(
            Long studentId
    );

    List<ClassroomEnrollment> findByClassroom_IdOrderByJoinedAtDesc(
            UUID classroomId
    );

    long countByClassroom_Id(UUID classroomId);
}