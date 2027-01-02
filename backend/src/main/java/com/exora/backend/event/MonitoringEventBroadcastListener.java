package com.exora.backend.event;

import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import com.exora.backend.config.MonitoringWebSocketHandler;

@Component
public class MonitoringEventBroadcastListener {

    private final MonitoringWebSocketHandler webSocketHandler;

    public MonitoringEventBroadcastListener(
            MonitoringWebSocketHandler webSocketHandler) {
        this.webSocketHandler = webSocketHandler;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onMonitoringEventCreated(MonitoringEventCreated event) {

        webSocketHandler.broadcast(
                event.examId(),
                new MonitoringMessage(
                        event.attemptId(),
                        event.eventId(),
                        event.eventType(),
                        event.occurredAt()
                )
        );
    }

    public record MonitoringMessage(
            java.util.UUID attemptId,
            java.util.UUID eventId,
            String eventType,
            java.time.Instant occurredAt
    ) {
    }
}
