package com.exora.backend.entity;

import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(
    name = "exam_attempt_questions",
    uniqueConstraints = {
        @UniqueConstraint(
            name = "uk_attempt_question",
            columnNames = {"attempt_id", "question_id"}
        ),
        @UniqueConstraint(
            name = "uk_attempt_display_order",
            columnNames = {"attempt_id", "display_order"}
        )
    }
)
public class ExamAttemptQuestion {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(nullable = false, updatable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "attempt_id", nullable = false)
    private ExamAttempt attempt;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "question_id", nullable = false)
    private Question question;

    @Column(name = "display_order", nullable = false)
    private Integer displayOrder;

    protected ExamAttemptQuestion() {
    }

    public ExamAttemptQuestion(
            ExamAttempt attempt,
            Question question,
            Integer displayOrder) {
        this.attempt = attempt;
        this.question = question;
        this.displayOrder = displayOrder;
    }

    public UUID getId() {
        return id;
    }

    public ExamAttempt getAttempt() {
        return attempt;
    }

    public Question getQuestion() {
        return question;
    }

    public Integer getDisplayOrder() {
        return displayOrder;
    }
}
