package com.exora.backend.entity;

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
import jakarta.persistence.Table;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

@Entity
@Table(name = "exam_questions")
public class Question {

    public enum QuestionType {
        MCQ,
        DESCRIPTIVE
    }

    public enum Choice {
        A,
        B,
        C,
        D
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "exam_id", nullable = false)
    private Exam exam;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(
        name = "question_type",
        nullable = false,
        length = 20,
        check = @CheckConstraint(
            name = "chk_exam_questions_question_type",
            constraint = "question_type IN ('MCQ', 'DESCRIPTIVE')"
        )
    )
    private QuestionType questionType;

    @NotBlank
    @Size(max = 2000)
    @Column(
        name = "question_text",
        nullable = false,
        length = 2000,
        check = @CheckConstraint(
            name = "chk_exam_questions_question_text_not_blank",
            constraint = "char_length(trim(question_text)) > 0"
        )
    )
    private String questionText;

    @Size(max = 500)
    @Column(name = "choice_a", length = 500)
    private String choiceA;

    @Size(max = 500)
    @Column(name = "choice_b", length = 500)
    private String choiceB;

    @Size(max = 500)
    @Column(name = "choice_c", length = 500)
    private String choiceC;

    @Size(max = 500)
    @Column(name = "choice_d", length = 500)
    private String choiceD;

    @Enumerated(EnumType.STRING)
    @Column(
        name = "correct_choice",
        length = 1,
        check = @CheckConstraint(
            name = "chk_exam_questions_correct_choice",
            constraint = "correct_choice IS NULL OR correct_choice IN ('A', 'B', 'C', 'D')"
        )
    )
    private Choice correctChoice;

    @Size(max = 10000)
    @Column(name = "model_answer", length = 10000)
    private String modelAnswer;

    @Size(max = 10000)
    @Column(name = "grading_guidelines", length = 10000)
    private String gradingGuidelines;

    @NotNull
    @Min(1)
    @Max(100)
    @Column(
        name = "points",
        nullable = false,
        check = @CheckConstraint(
            name = "chk_exam_questions_points",
            constraint = "points BETWEEN 1 AND 100"
        )
    )
    private Integer points;

    @NotNull
    @Min(1)
    @Column(
        name = "question_order",
        nullable = false,
        check = @CheckConstraint(
            name = "chk_exam_questions_question_order",
            constraint = "question_order >= 1"
        )
    )
    private Integer questionOrder;

    protected Question() {
    }

    public Question(
        Exam exam,
        QuestionType questionType,
        String questionText,
        String choiceA,
        String choiceB,
        String choiceC,
        String choiceD,
        Choice correctChoice,
        String modelAnswer,
        String gradingGuidelines,
        Integer points,
        Integer questionOrder
    ) {
        this.exam = exam;
        this.questionType = questionType;
        this.questionText = questionText;
        this.choiceA = choiceA;
        this.choiceB = choiceB;
        this.choiceC = choiceC;
        this.choiceD = choiceD;
        this.correctChoice = correctChoice;
        this.modelAnswer = modelAnswer;
        this.gradingGuidelines = gradingGuidelines;
        this.points = points;
        this.questionOrder = questionOrder;
    }

    public UUID getId() {
        return id;
    }

    public Exam getExam() {
        return exam;
    }

    public QuestionType getQuestionType() {
        return questionType;
    }

    public String getQuestionText() {
        return questionText;
    }

    public String getChoiceA() {
        return choiceA;
    }

    public String getChoiceB() {
        return choiceB;
    }

    public String getChoiceC() {
        return choiceC;
    }

    public String getChoiceD() {
        return choiceD;
    }

    public Choice getCorrectChoice() {
        return correctChoice;
    }

    public String getModelAnswer() {
        return modelAnswer;
    }

    public String getGradingGuidelines() {
        return gradingGuidelines;
    }

    public Integer getPoints() {
        return points;
    }

    public Integer getQuestionOrder() {
        return questionOrder;
    }
}