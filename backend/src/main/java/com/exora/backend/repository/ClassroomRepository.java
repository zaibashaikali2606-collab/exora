package com.exora.backend.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.exora.backend.entity.Classroom;

public interface ClassroomRepository extends JpaRepository<Classroom, UUID> {

    List<Classroom> findByTeacher_IdOrderByCreatedAtDesc(Long teacherId);

    Optional<Classroom> findByIdAndTeacher_Id(UUID classroomId, Long teacherId);

    Optional<Classroom> findByJoinCode(String joinCode);

    boolean existsByJoinCode(String joinCode);
}