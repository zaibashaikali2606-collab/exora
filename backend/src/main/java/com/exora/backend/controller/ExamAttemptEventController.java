package com.exora.backend.controller;

import java.time.Instant;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.exora.backend.entity.ExamAttempt;
import com.exora.backend.entity.ExamAttemptEvent;
import com.exora.backend.repository.ExamAttemptEventRepository;
import com.exora.backend.repository.ExamAttemptRepository;
import com.exora.backend.service.AuthService;

@RestController
@RequestMapping("/api/student/attempts")
public class ExamAttemptEventController {

    private final ExamAttemptRepository attemptRepository;
    private final ExamAttemptEventRepository eventRepository;

    public ExamAttemptEventController(
            ExamAttemptRepository attemptRepository,
            ExamAttemptEventRepository eventRepository) {
        this.attemptRepository = attemptRepository;
        this.eventRepository = eventRepository;
    }

    @PostMapping("/{attemptId}/monitoring-events")
    @Transactional
    public EventResponse recordEvent(
            @PathVariable UUID attemptId,
            @RequestBody EventRequest request,
            Authentication authentication) {

        if (authentication == null
                || !(authentication.getPrincipal()
                instanceof AuthService.AuthenticatedUser user)) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Please log in as a student."
            );
        }

        if (request == null || request.eventType() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Event type is required."
            );
        }

        ExamAttempt attempt = attemptRepository
                .findByIdAndStudent_Id(attemptId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Exam attempt not found."
                ));

        if (attempt.getStatus() != ExamAttempt.Status.IN_PROGRESS
                || !Instant.now().isBefore(attempt.getExpiresAt())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Monitoring events can only be recorded during an active exam."
            );
        }

        ExamAttemptEvent.EventType eventType;

        try {
            eventType = ExamAttemptEvent.EventType.valueOf(
                    request.eventType()
            );
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Unsupported monitoring event type."
            );
        }

        ExamAttemptEvent event = new ExamAttemptEvent(
                attempt,
                eventType,
                Instant.now()
        );

        ExamAttemptEvent savedEvent = eventRepository.save(event);

        return new EventResponse(
                savedEvent.getId(),
                savedEvent.getEventType().name(),
                savedEvent.getOccurredAt()
        );
    }

    public record EventRequest(String eventType) {
    }

    public record EventResponse(
            UUID eventId,
            String eventType,
            Instant occurredAt
    ) {
    }
}
