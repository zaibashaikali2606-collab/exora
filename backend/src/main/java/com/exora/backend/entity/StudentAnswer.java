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
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(
    name = "student_answers",
    uniqueConstraints = {
        @UniqueConstraint(columnNames = {"attempt_id", "question_id"})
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

    // Final score entered or approved by the teacher.
    @Column(name = "awarded_points")
    private Integer awardedPoints;

    // AI's proposed score and explanation, awaiting teacher review.
    @Column(name = "ai_suggested_points")
    private Integer aiSuggestedPoints;

    @Column(name = "ai_feedback", columnDefinition = "TEXT")
    private String aiFeedback;

    @Column(name = "ai_graded_at")
    private Instant aiGradedAt;

    // True after the teacher saves a final score for this answer.
    @Column(
        name = "teacher_reviewed",
        nullable = false,
        columnDefinition = "boolean default false"
    )
    private boolean teacherReviewed = false;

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

    public Integer getAiSuggestedPoints() {
        return aiSuggestedPoints;
    }

    public String getAiFeedback() {
        return aiFeedback;
    }

    public Instant getAiGradedAt() {
        return aiGradedAt;
    }

    public boolean isTeacherReviewed() {
        return teacherReviewed;
    }

    public void updateAnswer(String selectedChoice, String answerText) {
        this.selectedChoice = selectedChoice;
        this.answerText = answerText;
    }

    public void setAwardedPoints(Integer awardedPoints) {
        this.awardedPoints = awardedPoints;
    }

    public void setTeacherFinalGrade(Integer awardedPoints) {
        this.awardedPoints = awardedPoints;
        this.teacherReviewed = true;
    }

    public void setAiSuggestion(
            Integer aiSuggestedPoints,
            String aiFeedback,
            Instant aiGradedAt) {
        this.aiSuggestedPoints = aiSuggestedPoints;
        this.aiFeedback = aiFeedback;
        this.aiGradedAt = aiGradedAt;
    }
}