package com.exora.backend.config;

import java.io.IOException;
import java.security.Principal;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import com.exora.backend.repository.ExamRepository;
import com.exora.backend.service.AuthService;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Component
public class MonitoringWebSocketHandler extends TextWebSocketHandler {

    private final ExamRepository examRepository;
    private final ObjectMapper objectMapper;

    private final ConcurrentHashMap<UUID, Set<WebSocketSession>> subscriptions =
            new ConcurrentHashMap<>();

    public MonitoringWebSocketHandler(
            ExamRepository examRepository,
            ObjectMapper objectMapper) {
        this.examRepository = examRepository;
        this.objectMapper = objectMapper;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session)
            throws Exception {

        Principal principal = session.getPrincipal();

        if (!(principal instanceof Authentication authentication)
                || !(authentication.getPrincipal()
                instanceof AuthService.AuthenticatedUser user)
                || !"TEACHER".equals(user.getRole().name())) {

            session.close(CloseStatus.NOT_ACCEPTABLE);
            return;
        }

        session.getAttributes().put("teacherId", user.getId());
    }

    @Override
    protected void handleTextMessage(
            WebSocketSession session,
            TextMessage message) throws Exception {

        Object teacherIdAttribute =
                session.getAttributes().get("teacherId");

        if (!(teacherIdAttribute instanceof Long teacherId)) {
            session.close(CloseStatus.NOT_ACCEPTABLE);
            return;
        }

        JsonNode request = objectMapper.readTree(message.getPayload());

        if (!"SUBSCRIBE".equals(request.path("action").asText())) {
            session.sendMessage(new TextMessage(
                    "{\"error\":\"Unsupported action.\"}"
            ));
            return;
        }

        String examIdValue = request.path("examId").asText();

        UUID examId;

        try {
            examId = UUID.fromString(examIdValue);
        } catch (IllegalArgumentException exception) {
            session.sendMessage(new TextMessage(
                    "{\"error\":\"Invalid exam ID.\"}"
            ));
            return;
        }

        boolean ownsExam = examRepository
                .findByIdAndTeacher_Id(examId, teacherId)
                .isPresent();

        if (!ownsExam) {
            session.sendMessage(new TextMessage(
                    "{\"error\":\"You cannot monitor this exam.\"}"
            ));
            session.close(CloseStatus.NOT_ACCEPTABLE);
            return;
        }

        unsubscribe(session);

        subscriptions.computeIfAbsent(
                examId,
                ignored -> ConcurrentHashMap.newKeySet()
        ).add(session);

        session.getAttributes().put("examId", examId);

        session.sendMessage(new TextMessage(
                "{\"status\":\"SUBSCRIBED\"}"
        ));
    }

    public void broadcast(UUID examId, Object event) {

        Set<WebSocketSession> sessions = subscriptions.get(examId);

        if (sessions == null || sessions.isEmpty()) {
            return;
        }

        try {
            String payload = objectMapper.writeValueAsString(event);

            for (WebSocketSession session : sessions) {
                if (session.isOpen()) {
                    try {
                        synchronized (session) {
                            session.sendMessage(new TextMessage(payload));
                        }
                    } catch (IOException exception) {
                        unsubscribe(session);
                    }
                } else {
                    unsubscribe(session);
                }
            }
        } catch (Exception exception) {
            throw new IllegalStateException(
                    "Could not broadcast monitoring event.",
                    exception
            );
        }
    }

    private void unsubscribe(WebSocketSession session) {

        Object examIdAttribute = session.getAttributes().get("examId");

        if (examIdAttribute instanceof UUID examId) {
            Set<WebSocketSession> sessions = subscriptions.get(examId);

            if (sessions != null) {
                sessions.remove(session);

                if (sessions.isEmpty()) {
                    subscriptions.remove(examId, sessions);
                }
            }

            session.getAttributes().remove("examId");
        }
    }

    @Override
    public void afterConnectionClosed(
            WebSocketSession session,
            CloseStatus status) {
        unsubscribe(session);
    }
}
