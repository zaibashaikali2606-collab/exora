package com.exora.backend.entity;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(
    name = "exam_assignments",
    uniqueConstraints = {
        @UniqueConstraint(
            name = "uk_exam_assignments_classroom_exam",
            columnNames = {"classroom_id", "exam_id"}
        )
    }
)
public class ExamAssignment {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(nullable = false, updatable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "classroom_id", nullable = false)
    private Classroom classroom;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "exam_id", nullable = false)
    private Exam exam;

    @Column(name = "assigned_at", nullable = false, updatable = false)
    private Instant assignedAt;

    protected ExamAssignment() {
    }

    public ExamAssignment(Classroom classroom, Exam exam) {
        this.classroom = classroom;
        this.exam = exam;
    }

    @PrePersist
    protected void onCreate() {
        this.assignedAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public Classroom getClassroom() {
        return classroom;
    }

    public Exam getExam() {
        return exam;
    }

    public Instant getAssignedAt() {
        return assignedAt;
    }
}