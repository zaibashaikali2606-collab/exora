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
@Table(name = "exam_attempt_events")
public class ExamAttemptEvent {

    public enum EventType {
        TAB_HIDDEN,
        WINDOW_BLUR,
        FULLSCREEN_EXIT
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "attempt_id", nullable = false)
    private ExamAttempt attempt;

    @Enumerated(EnumType.STRING)
    @Column(name = "event_type", nullable = false, length = 30)
    private EventType eventType;

    @Column(name = "occurred_at", nullable = false)
    private Instant occurredAt;

    protected ExamAttemptEvent() {
    }

    public ExamAttemptEvent(
            ExamAttempt attempt,
            EventType eventType,
            Instant occurredAt
    ) {
        this.attempt = attempt;
        this.eventType = eventType;
        this.occurredAt = occurredAt;
    }

    public UUID getId() {
        return id;
    }

    public ExamAttempt getAttempt() {
        return attempt;
    }

    public EventType getEventType() {
        return eventType;
    }

    public Instant getOccurredAt() {
        return occurredAt;
    }
}
