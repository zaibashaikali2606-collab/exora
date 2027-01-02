package com.exora.backend.event;

import java.time.Instant;
import java.util.UUID;

public record MonitoringEventCreated(
        UUID examId,
        UUID attemptId,
        UUID eventId,
        String eventType,
        Instant occurredAt
) {
}
