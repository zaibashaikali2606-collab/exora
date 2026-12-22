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
    name = "student_answers",
    uniqueConstraints = {
        @UniqueConstraint(
            columnNames = {"attempt_id", "question_id"}
        )
    }
)
public class StudentAnswer {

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

    @Column(name = "selected_choice", length = 1)
    private String selectedChoice;

    @Column(name = "answer_text", columnDefinition = "TEXT")
    private String answerText;

    @Column(name = "awarded_points")
    private Integer awardedPoints;

    protected StudentAnswer() {
    }

    public StudentAnswer(
            ExamAttempt attempt,
            Question question,
            String selectedChoice,
            String answerText) {
        this.attempt = attempt;
        this.question = question;
        this.selectedChoice = selectedChoice;
        this.answerText = answerText;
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

    public String getSelectedChoice() {
        return selectedChoice;
    }

    public String getAnswerText() {
        return answerText;
    }

    public Integer getAwardedPoints() {
        return awardedPoints;
    }

    public void updateAnswer(String selectedChoice, String answerText) {
        this.selectedChoice = selectedChoice;
        this.answerText = answerText;
    }

    public void setAwardedPoints(Integer awardedPoints) {
        this.awardedPoints = awardedPoints;
    }
}