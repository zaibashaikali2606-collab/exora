package com.exora.backend.entity;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.CheckConstraint;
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
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Entity
@Table(name = "exams")
public class Exam {

    public enum Status {
        DRAFT,
        PUBLISHED,
        ARCHIVED
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "teacher_id")
    private User teacher;

    @NotBlank
    @Size(max = 150)
    @Column(
        name = "title",
        nullable = false,
        length = 150,
        check = @CheckConstraint(
            name = "chk_exams_title_not_blank",
            constraint = "char_length(trim(title)) > 0"
        )
    )
    private String title;

    @Size(max = 1000)
    @Column(name = "description", length = 1000)
    private String description;

    @NotNull
    @Min(1)
    @Max(480)
    @Column(
        name = "duration_minutes",
        nullable = false,
        check = @CheckConstraint(
            name = "chk_exams_duration_minutes",
            constraint = "duration_minutes BETWEEN 1 AND 480"
        )
    )
    private Integer durationMinutes;

    @NotNull
    @Min(1)
    @Max(10)
    @Column(
        name = "attempt_limit",
        nullable = false,
        columnDefinition = "integer default 1",
        check = @CheckConstraint(
            name = "chk_exams_attempt_limit",
            constraint = "attempt_limit BETWEEN 1 AND 10"
        )
    )
    private Integer attemptLimit = 1;

    @Column(name = "available_from")
    private Instant availableFrom;

    @Column(name = "available_until")
    private Instant availableUntil;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(
        name = "status",
        nullable = false,
        length = 20,
        check = @CheckConstraint(
            name = "chk_exams_status",
            constraint = "status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')"
        )
    )
    private Status status = Status.DRAFT;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Exam() {
    }

    public Exam(
            User teacher,
            String title,
            String description,
            Integer durationMinutes,
            Integer attemptLimit) {
        this.teacher = teacher;
        this.title = title;
        this.description = description;
        this.durationMinutes = durationMinutes;
        this.attemptLimit = attemptLimit == null ? 1 : attemptLimit;
        this.status = Status.DRAFT;
    }

    // Backward-compatible constructor for existing callers.
    public Exam(
            String title,
            String description,
            Integer durationMinutes,
            Integer attemptLimit) {
        this(null, title, description, durationMinutes, attemptLimit);
    }

    // Backward-compatible constructor: defaults to one attempt.
    public Exam(
            String title,
            String description,
            Integer durationMinutes) {
        this(null, title, description, durationMinutes, 1);
    }

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public User getTeacher() {
        return teacher;
    }

    public String getTitle() {
        return title;
    }

    public String getDescription() {
        return description;
    }

    public Integer getDurationMinutes() {
        return durationMinutes;
    }

    public Integer getAttemptLimit() {
        return attemptLimit;
    }

    public Status getStatus() {
        return status;
    }

    public Instant getAvailableFrom() {
        return availableFrom;
    }

    public Instant getAvailableUntil() {
        return availableUntil;
    }

    public void setAvailabilityWindow(Instant availableFrom, Instant availableUntil) {
        if (availableFrom == null || availableUntil == null) {
            throw new IllegalArgumentException(
                    "Both exam availability dates are required."
            );
        }

        if (!availableUntil.isAfter(availableFrom)) {
            throw new IllegalArgumentException(
                    "The closing time must be later than the opening time."
            );
        }

        this.availableFrom = availableFrom;
        this.availableUntil = availableUntil;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void assignTeacher(User teacher) {
        if (teacher == null) {
            throw new IllegalArgumentException("Teacher is required.");
        }

        if (this.teacher != null) {
            throw new IllegalStateException(
                    "This exam already has an owner."
            );
        }

        this.teacher = teacher;
    }

    public void publish() {
        this.status = Status.PUBLISHED;
    }
    public void archive() {
    this.status = Status.ARCHIVED;
}
}