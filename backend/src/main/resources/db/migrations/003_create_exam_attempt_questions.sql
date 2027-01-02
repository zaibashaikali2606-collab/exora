CREATE TABLE IF NOT EXISTS exam_attempt_questions (
    id UUID PRIMARY KEY,
    attempt_id UUID NOT NULL,
    question_id UUID NOT NULL,
    display_order INTEGER NOT NULL,

    CONSTRAINT fk_attempt_questions_attempt
        FOREIGN KEY (attempt_id)
        REFERENCES exam_attempts(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_attempt_questions_question
        FOREIGN KEY (question_id)
        REFERENCES exam_questions(id)
        ON DELETE CASCADE,

    CONSTRAINT uk_attempt_question
        UNIQUE (attempt_id, question_id),

    CONSTRAINT uk_attempt_display_order
        UNIQUE (attempt_id, display_order),

    CONSTRAINT chk_attempt_display_order
        CHECK (display_order >= 1)
);

CREATE INDEX IF NOT EXISTS idx_attempt_questions_attempt
    ON exam_attempt_questions(attempt_id);
