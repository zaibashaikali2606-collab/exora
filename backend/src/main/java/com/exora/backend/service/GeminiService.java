package com.exora.backend.service;

import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

@Service
public class GeminiService {

    private final RestClient restClient;
    private final String model;

    public GeminiService(
        @Value("${gemini.api.key}") String apiKey,
        @Value("${gemini.api.model:gemini-3.8-flash}") String model) {

    this.restClient = RestClient.builder()
            .baseUrl("https://generativelanguage.googleapis.com")
            .defaultHeader("x-goog-api-key", apiKey)
            .defaultHeader("Content-Type", "application/json")
            .build();

    this.model = model;
}

    @SuppressWarnings("unchecked")
    public String generateResponse(String prompt) {

        Map<String, Object> requestBody = Map.of(
                "contents", List.of(
                        Map.of(
                                "parts", List.of(
                                        Map.of("text", prompt)
                                )
                        )
                )
        );

        Map<String, Object> response = restClient.post()
                .uri("/v1beta/models/{model}:generateContent", model)
                .body(requestBody)
                .retrieve()
                .body(Map.class);

        if (response == null) {
            throw new IllegalStateException("Empty response from Gemini");
        }

        Object candidatesValue = response.get("candidates");

        if (!(candidatesValue instanceof List<?> candidates)
                || candidates.isEmpty()) {
            throw new IllegalStateException(
                    "Gemini returned no response candidates");
        }

        Map<String, Object> candidate =
                (Map<String, Object>) candidates.get(0);

        Map<String, Object> content =
                (Map<String, Object>) candidate.get("content");

        List<Map<String, Object>> parts =
                (List<Map<String, Object>>) content.get("parts");

        StringBuilder result = new StringBuilder();

        for (Map<String, Object> part : parts) {
            Object text = part.get("text");

            if (text instanceof String value) {
                result.append(value);
            }
        }

        if (result.isEmpty()) {
            throw new IllegalStateException(
                    "Gemini returned no generated text");
        }

        return result.toString();
    }
}
