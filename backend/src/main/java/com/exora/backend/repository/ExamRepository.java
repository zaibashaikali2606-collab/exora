package com.exora.backend.repository;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.exora.backend.entity.Exam;

public interface ExamRepository extends JpaRepository<Exam, UUID> {
}