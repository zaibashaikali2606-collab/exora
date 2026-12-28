
package com.exora.backend.entity;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "exam_attempts")
public class ExamAttempt {

    public enum Status {
        IN_PROGRESS,
        SUBMITTED,
        TIME_EXPIRED
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(nullable = false, updatable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "student_id", nullable = false)
    private User student;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "exam_id", nullable = false)
    private Exam exam;

    @Column(name = "started_at", nullable = false, updatable = false)
    private Instant startedAt;

    @Column(name = "expires_at", nullable = false, updatable = false)
    private Instant expiresAt;

    @Column(name = "submitted_at")
    private Instant submittedAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status = Status.IN_PROGRESS;

    @Column(name = "marks_obtained")
    private Integer marksObtained;

    @Column(name = "total_marks")
    private Integer totalMarks;
    @Column(
    name = "results_finalized",
    nullable = false,
    columnDefinition = "boolean default false"
)
private boolean resultsFinalized = false;

@Column(name = "results_finalized_at")
private Instant resultsFinalizedAt;

    protected ExamAttempt() {
    }

    public ExamAttempt(
            User student,
            Exam exam,
            Instant startedAt,
            Instant expiresAt) {
        this.student = student;
        this.exam = exam;
        this.startedAt = startedAt;
        this.expiresAt = expiresAt;
        this.status = Status.IN_PROGRESS;
    }

    public UUID getId() {
        return id;
    }

    public User getStudent() {
        return student;
    }

    public Exam getExam() {
        return exam;
    }

    public Instant getStartedAt() {
        return startedAt;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }

    public Instant getSubmittedAt() {
        return submittedAt;
    }

    public Status getStatus() {
        return status;
    }

    public Integer getMarksObtained() {
        return marksObtained;
    }

    public Integer getTotalMarks() {
        return totalMarks;
    }
    public boolean isResultsFinalized() {
    return resultsFinalized;
}

    public Instant getResultsFinalizedAt() {
    return resultsFinalizedAt;
}
    public void submit(
            Instant submittedAt,
            Status status,
            Integer marksObtained,
            Integer totalMarks) {
        if (this.status != Status.IN_PROGRESS) {
            throw new IllegalStateException("Exam attempt has already been completed.");
        }

        if (status != Status.SUBMITTED && status != Status.TIME_EXPIRED) {
            throw new IllegalArgumentException("Invalid completion status.");
        }

        this.submittedAt = submittedAt;
        this.status = status;
        this.marksObtained = marksObtained;
        this.totalMarks = totalMarks;
    }
   public void updateMarksObtained(Integer updatedMarks) {
    if (this.resultsFinalized) {
        throw new IllegalStateException(
                "Finalized results cannot be modified."
        );
    }

    if (this.status == Status.IN_PROGRESS) {
        throw new IllegalStateException(
                "An in-progress attempt cannot be graded."
        );
    }

    if (updatedMarks == null
            || this.totalMarks == null
            || updatedMarks < 0
            || updatedMarks > this.totalMarks) {
        throw new IllegalArgumentException(
                "The score must be between 0 and the attempt's total marks."
        );
    }

    this.marksObtained = updatedMarks;
}
public void finalizeResults(Instant finalizedAt) {
    if (this.status == Status.IN_PROGRESS) {
        throw new IllegalStateException(
                "An in-progress attempt cannot be finalized."
        );
    }

    if (this.resultsFinalized) {
        throw new IllegalStateException(
                "Results have already been finalized."
        );
    }

    if (finalizedAt == null) {
        throw new IllegalArgumentException(
                "Finalization timestamp is required."
        );
    }

    this.resultsFinalized = true;
    this.resultsFinalizedAt = finalizedAt;
}
}
