package com.restfulretreat.api.assistant.provider;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Consumer;

@Component
public class GeminiProvider {

    private static final Logger log =
            LoggerFactory.getLogger(GeminiProvider.class);

    private static final String GENERATE_URL =
            "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent";

    private static final String STREAM_URL =
            "https://generativelanguage.googleapis.com/v1beta/models/{model}:streamGenerateContent?alt=sse";

    /** Temporary Gemini failures worth retrying (overload, rate limit, hiccups). */
    private static final Set<Integer> RETRYABLE_STATUSES = Set.of(429, 500, 503, 504);

    private static final int MAX_ATTEMPTS = 3;
    private static final long INITIAL_BACKOFF_MS = 1000;

    private static final JsonMapper MAPPER = JsonMapper.builder().build();

    private final RestClient restClient;
    private final String apiKey;
    private final String model;
    private final int maxOutputTokens;
    private final String thinkingLevel;

    public GeminiProvider(
            RestClient.Builder restClientBuilder,
            @Value("${app.assistant.gemini.api-key:}") String apiKey,
            @Value("${app.assistant.gemini.model:gemini-3.6-flash}") String model,
            @Value("${app.assistant.gemini.max-output-tokens:1024}") int maxOutputTokens,
            @Value("${app.assistant.gemini.thinking-level:}") String thinkingLevel
    ) {
        this.restClient = restClientBuilder.build();
        this.apiKey = apiKey;
        this.model = model;
        this.maxOutputTokens = maxOutputTokens;
        this.thinkingLevel = thinkingLevel;
    }

    // ------------------------------------------------------------------
    // Streaming (use this for the chat UI: first words appear immediately)
    // ------------------------------------------------------------------

    /**
     * Streams the reply. {@code onChunk} is called with each piece of text as
     * soon as Gemini produces it. Returns the complete reply text at the end
     * so the caller can save it.
     *
     * Retries on temporary errors only before any text has been sent.
     */
    public String streamReply(
            String instructions,
            List<Map<String, String>> conversationHistory,
            Consumer<String> onChunk
    ) {

        requireApiKey();

        Map<String, Object> requestBody =
                buildRequestBody(instructions, conversationHistory);

        long backoffMs = INITIAL_BACKOFF_MS;

        for (int attempt = 1; ; attempt++) {

            StringBuilder full = new StringBuilder();
            long generationStartedAt = System.nanoTime();
            int currentAttempt = attempt;
            AtomicBoolean firstChunkLogged = new AtomicBoolean(false);
            Consumer<String> timedOnChunk = chunk -> {
                if (firstChunkLogged.compareAndSet(false, true)) {
                    long firstChunkMs = (System.nanoTime() - generationStartedAt) / 1_000_000;
                    log.info("Gemini first text chunk received after {} ms (model={}, attempt={})",
                            firstChunkMs, model, currentAttempt);
                }
                onChunk.accept(chunk);
            };

            try {

                log.info("Starting Gemini stream (model={}, attempt={}, maxOutputTokens={})",
                        model, attempt, maxOutputTokens);
                streamOnce(requestBody, full, timedOnChunk);

                if (full.length() == 0) {
                    throw new ResponseStatusException(
                            HttpStatus.BAD_GATEWAY,
                            "Gemini returned no text content"
                    );
                }

                long totalMs = (System.nanoTime() - generationStartedAt) / 1_000_000;
                log.info("Gemini stream completed in {} ms (model={}, attempt={}, responseChars={})",
                        totalMs, model, attempt, full.length());
                return full.toString().trim();

            } catch (UpstreamStatusException exception) {

                int status = exception.status;

                boolean canRetry = RETRYABLE_STATUSES.contains(status)
                        && attempt < MAX_ATTEMPTS
                        && full.length() == 0;

                if (!canRetry) {
                    throw toResponseStatus(status);
                }

                log.warn(
                        "Gemini returned HTTP {} (attempt {}/{}). Retrying in {} ms.",
                        status, attempt, MAX_ATTEMPTS, backoffMs
                );

                sleep(backoffMs);
                backoffMs *= 2;

            } catch (RestClientException exception) {

                log.error("Could not connect to Gemini API", exception);

                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "Could not connect to the Gemini API"
                );
            }
        }
    }

    private void streamOnce(
            Map<String, Object> requestBody,
            StringBuilder full,
            Consumer<String> onChunk
    ) {

        restClient.post()
                .uri(STREAM_URL, model)
                .header("x-goog-api-key", apiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .accept(MediaType.TEXT_EVENT_STREAM)
                .body(requestBody)
                .exchange((request, response) -> {

                    if (response.getStatusCode().isError()) {

                        String body = new String(
                                response.getBody().readAllBytes(),
                                StandardCharsets.UTF_8
                        );

                        log.error(
                                "Gemini API returned HTTP {}. Response body: {}",
                                response.getStatusCode().value(),
                                body
                        );

                        throw new UpstreamStatusException(
                                response.getStatusCode().value()
                        );
                    }

                    try (BufferedReader reader = new BufferedReader(
                            new InputStreamReader(
                                    response.getBody(),
                                    StandardCharsets.UTF_8
                            ))) {

                        String line;

                        while ((line = reader.readLine()) != null) {

                            if (!line.startsWith("data:")) {
                                continue;
                            }

                            String json = line.substring(5).trim();

                            if (json.isEmpty() || "[DONE]".equals(json)) {
                                continue;
                            }

                            handleChunk(json, full, onChunk);
                        }
                    }

                    return null;
                });
    }

    private void handleChunk(
            String json,
            StringBuilder full,
            Consumer<String> onChunk
    ) {

        JsonNode node = MAPPER.readTree(json);

        JsonNode candidates = node.path("candidates");

        if (!candidates.isArray() || candidates.size() == 0) {

            String reason = node.path("promptFeedback")
                    .path("blockReason")
                    .asString("");

            if (!reason.isBlank()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "Gemini blocked the request: " + reason
                );
            }

            return;
        }

        JsonNode candidate = candidates.get(0);

        String finishReason = candidate.path("finishReason").asString("");

        if (!finishReason.isBlank() && !"STOP".equals(finishReason)) {
            log.warn("Gemini finishReason={}", finishReason);
        }

        JsonNode parts = candidate.path("content").path("parts");

        if (!parts.isArray()) {
            return;
        }

        for (JsonNode part : parts) {

            // Skip "thought" summaries if they are ever enabled.
            if (part.path("thought").asBoolean(false)) {
                continue;
            }

            String text = part.path("text").asString("");

            if (!text.isEmpty()) {
                full.append(text);
                onChunk.accept(text);
            }
        }
    }

    // ------------------------------------------------------------------
    // Non-streaming (kept for anything that needs the whole reply at once)
    // ------------------------------------------------------------------

    public String generateReply(
            String instructions,
            List<Map<String, String>> conversationHistory
    ) {

        requireApiKey();

        Map<String, Object> requestBody =
                buildRequestBody(instructions, conversationHistory);

        long backoffMs = INITIAL_BACKOFF_MS;

        for (int attempt = 1; ; attempt++) {

            try {

                JsonNode response = restClient.post()
                        .uri(GENERATE_URL, model)
                        .header("x-goog-api-key", apiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(requestBody)
                        .retrieve()
                        .body(JsonNode.class);

                return extractText(response);

            } catch (RestClientResponseException exception) {

                int status = exception.getStatusCode().value();

                log.error(
                        "Gemini API returned HTTP {}. Response body: {}",
                        status,
                        exception.getResponseBodyAsString()
                );

                if (!RETRYABLE_STATUSES.contains(status)
                        || attempt >= MAX_ATTEMPTS) {
                    throw toResponseStatus(status);
                }

                log.warn(
                        "Retrying Gemini (attempt {}/{}) in {} ms.",
                        attempt, MAX_ATTEMPTS, backoffMs
                );

                sleep(backoffMs);
                backoffMs *= 2;

            } catch (RestClientException exception) {

                log.error("Could not connect to Gemini API", exception);

                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "Could not connect to the Gemini API"
                );
            }
        }
    }

    private String extractText(JsonNode response) {

        if (response == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Gemini returned an empty response"
            );
        }

        JsonNode candidates = response.path("candidates");

        if (!candidates.isArray() || candidates.size() == 0) {

            String reason = response.path("promptFeedback")
                    .path("blockReason")
                    .asString("");

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    reason.isBlank()
                            ? "Gemini did not return a response"
                            : "Gemini blocked the request: " + reason
            );
        }

        JsonNode firstCandidate = candidates.get(0);
        JsonNode parts = firstCandidate.path("content").path("parts");

        StringBuilder answer = new StringBuilder();

        if (parts.isArray()) {
            for (JsonNode part : parts) {

                if (part.path("thought").asBoolean(false)) {
                    continue;
                }

                String text = part.path("text").asString("");

                if (!text.isBlank()) {
                    if (answer.length() > 0) {
                        answer.append("\n");
                    }
                    answer.append(text);
                }
            }
        }

        if (answer.length() == 0) {

            String finishReason = firstCandidate
                    .path("finishReason")
                    .asString("UNKNOWN");

            log.warn(
                    "Gemini returned no text. finishReason={}. If this is "
                            + "MAX_TOKENS, raise app.assistant.gemini.max-output-tokens.",
                    finishReason
            );

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Gemini returned no text content (finishReason: "
                            + finishReason + ")"
            );
        }

        return answer.toString().trim();
    }

    // ------------------------------------------------------------------
    // Shared helpers
    // ------------------------------------------------------------------

    private Map<String, Object> buildRequestBody(
            String instructions,
            List<Map<String, String>> conversationHistory
    ) {

        List<Map<String, Object>> contents = new ArrayList<>();

        for (Map<String, String> message : conversationHistory) {

            String role = message.get("role");
            String content = message.get("content");

            if (content == null || content.isBlank()) {
                continue;
            }

            contents.add(Map.of(
                    "role", "assistant".equalsIgnoreCase(role) ? "model" : "user",
                    "parts", List.of(Map.of("text", content))
            ));
        }

        if (contents.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Conversation history is empty"
            );
        }

        Map<String, Object> generationConfig = new HashMap<>();
        generationConfig.put("temperature", 0.7);
        generationConfig.put("maxOutputTokens", maxOutputTokens);

        // Lower thinking = faster first token. Only sent when configured.
        // If Gemini answers 400 about this field, remove thinking-level
        // from application.yaml or use a value your model supports.
        if (thinkingLevel != null && !thinkingLevel.isBlank()) {
            generationConfig.put(
                    "thinkingConfig",
                    Map.of("thinkingLevel", thinkingLevel)
            );
        }

        Map<String, Object> requestBody = new HashMap<>();

        if (instructions != null && !instructions.isBlank()) {
            requestBody.put("systemInstruction", Map.of(
                    "parts", List.of(Map.of("text", instructions))
            ));
        }

        requestBody.put("contents", contents);
        requestBody.put("generationConfig", generationConfig);

        return requestBody;
    }

    private void requireApiKey() {
        if (apiKey == null || apiKey.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Gemini API key is not configured"
            );
        }
    }

    private ResponseStatusException toResponseStatus(int upstreamStatus) {

        if (upstreamStatus == 429 || upstreamStatus == 503) {
            return new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "The AI service is busy right now. Please try again shortly."
            );
        }

        return new ResponseStatusException(
                HttpStatus.BAD_GATEWAY,
                "Gemini API request failed with HTTP " + upstreamStatus
        );
    }

    private void sleep(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Request interrupted"
            );
        }
    }

    /** Internal signal: Gemini answered with an error status. */
    private static class UpstreamStatusException extends RuntimeException {
        final int status;

        UpstreamStatusException(int status) {
            super("Gemini HTTP " + status);
            this.status = status;
        }
    }
}