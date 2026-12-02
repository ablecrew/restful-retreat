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
import java.util.function.Consumer;

@Component
public class GroqProvider {
    private static final Logger log = LoggerFactory.getLogger(GroqProvider.class);
    private static final JsonMapper MAPPER = JsonMapper.builder().build();
    private static final Set<Integer> RETRYABLE_STATUSES = Set.of(429, 500, 502, 503, 504);
    private static final int MAX_ATTEMPTS = 3;
    private static final long INITIAL_BACKOFF_MS = 1000L;

    private final RestClient restClient;
    private final String apiKey;
    private final String model;
    private final int maxCompletionTokens;

    public GroqProvider(
            RestClient.Builder builder,
            @Value("${app.assistant.groq.api-key:}") String apiKey,
            @Value("${app.assistant.groq.base-url:https://api.groq.com/openai/v1}") String baseUrl,
            @Value("${app.assistant.groq.model:openai/gpt-oss-20b}") String model,
            @Value("${app.assistant.groq.max-completion-tokens:1024}") int maxCompletionTokens) {
        this.restClient = builder.baseUrl(baseUrl).build();
        this.apiKey = apiKey;
        this.model = model;
        this.maxCompletionTokens = maxCompletionTokens;
    }

    public String generateReply(String instructions, List<Map<String, String>> history) {
        requireApiKey();
        Map<String, Object> body = buildRequest(instructions, history, false);
        long backoff = INITIAL_BACKOFF_MS;

        for (int attempt = 1; ; attempt++) {
            try {
                JsonNode response = restClient.post()
                        .uri("/chat/completions")
                        .header("Authorization", "Bearer " + apiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(body)
                        .retrieve()
                        .body(JsonNode.class);
                String answer = extractMessageText(response);
                if (answer.isBlank()) {
                    throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                            "Groq returned no text content");
                }
                return answer;
            } catch (RestClientResponseException ex) {
                int status = ex.getStatusCode().value();
                logProviderError(status, ex.getResponseBodyAsString());
                if (!RETRYABLE_STATUSES.contains(status) || attempt >= MAX_ATTEMPTS) {
                    throw toResponseStatus(status);
                }
                sleep(backoff);
                backoff *= 2;
            } catch (ResponseStatusException ex) {
                throw ex;
            } catch (RestClientException ex) {
                log.error("Could not connect to Groq API", ex);
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                        "Could not connect to the AI provider");
            }
        }
    }

    public String streamReply(String instructions, List<Map<String, String>> history,
                              Consumer<String> onChunk) {
        requireApiKey();
        Map<String, Object> body = buildRequest(instructions, history, true);
        long backoff = INITIAL_BACKOFF_MS;

        for (int attempt = 1; ; attempt++) {
            StringBuilder full = new StringBuilder();
            try {
                streamOnce(body, full, onChunk);
                if (full.isEmpty()) {
                    throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                            "Groq returned no text content");
                }
                return full.toString().trim();
            } catch (UpstreamStatusException ex) {
                if (!RETRYABLE_STATUSES.contains(ex.status)
                        || attempt >= MAX_ATTEMPTS || !full.isEmpty()) {
                    throw toResponseStatus(ex.status);
                }
                log.warn("Groq returned HTTP {} (attempt {}/{}); retrying in {} ms",
                        ex.status, attempt, MAX_ATTEMPTS, backoff);
                sleep(backoff);
                backoff *= 2;
            } catch (RestClientException ex) {
                log.error("Could not connect to Groq streaming API", ex);
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                        "Could not connect to the AI provider");
            }
        }
    }

    private void streamOnce(Map<String, Object> body, StringBuilder full,
                            Consumer<String> onChunk) {
        restClient.post()
                .uri("/chat/completions")
                .header("Authorization", "Bearer " + apiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .accept(MediaType.TEXT_EVENT_STREAM)
                .body(body)
                .exchange((request, response) -> {
                    if (response.getStatusCode().isError()) {
                        String error = new String(response.getBody().readAllBytes(),
                                StandardCharsets.UTF_8);
                        logProviderError(response.getStatusCode().value(), error);
                        throw new UpstreamStatusException(response.getStatusCode().value());
                    }
                    try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                            response.getBody(), StandardCharsets.UTF_8))) {
                        String line;
                        while ((line = reader.readLine()) != null) {
                            if (!line.startsWith("data:")) continue;
                            String data = line.substring(5).trim();
                            if (data.isEmpty() || "[DONE]".equals(data)) continue;
                            handleStreamEvent(data, full, onChunk);
                        }
                    }
                    return null;
                });
    }

    private void handleStreamEvent(String json, StringBuilder full, Consumer<String> onChunk) {
        JsonNode root = MAPPER.readTree(json);
        JsonNode choices = root.path("choices");
        if (!choices.isArray() || choices.isEmpty()) return;
        JsonNode delta = choices.get(0).path("delta");
        JsonNode content = delta.path("content");
        if (content.isTextual()) {
            String text = content.asString();
            if (!text.isEmpty()) {
                full.append(text);
                onChunk.accept(text);
            }
        } else if (content.isArray()) {
            // Supports providers/models that encode text as content-part arrays.
            for (JsonNode part : content) {
                JsonNode textNode = part.path("text");
                if (textNode.isTextual() && !textNode.asString().isEmpty()) {
                    String text = textNode.asString();
                    full.append(text);
                    onChunk.accept(text);
                }
            }
        }
    }

    private Map<String, Object> buildRequest(String instructions,
                                             List<Map<String, String>> history,
                                             boolean stream) {
        List<Map<String, String>> messages = new ArrayList<>();
        if (instructions != null && !instructions.isBlank()) {
            messages.add(Map.of("role", "system", "content", instructions));
        }
        for (Map<String, String> item : history) {
            String content = item.get("content");
            if (content == null || content.isBlank()) continue;
            String role = "assistant".equalsIgnoreCase(item.get("role"))
                    ? "assistant" : "user";
            messages.add(Map.of("role", role, "content", content));
        }
        if (messages.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Conversation history is empty");
        }
        Map<String, Object> request = new HashMap<>();
        request.put("model", model);
        request.put("messages", messages);
        request.put("temperature", 0.7);
        request.put("max_completion_tokens", maxCompletionTokens);
        request.put("stream", stream);
        return request;
    }

    private String extractMessageText(JsonNode response) {
        if (response == null) return "";
        JsonNode choices = response.path("choices");
        if (!choices.isArray() || choices.isEmpty()) return "";
        JsonNode content = choices.get(0).path("message").path("content");
        if (content.isTextual()) return content.asString().trim();
        if (content.isArray()) {
            StringBuilder text = new StringBuilder();
            for (JsonNode part : content) {
                JsonNode value = part.path("text");
                if (value.isTextual()) text.append(value.asString());
            }
            return text.toString().trim();
        }
        return "";
    }

    private void requireApiKey() {
        if (apiKey == null || apiKey.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Groq API key is not configured");
        }
    }

    private ResponseStatusException toResponseStatus(int status) {
        if (status == 429 || status == 503) {
            return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "The AI service is busy right now. Please try again shortly.");
        }
        if (status == 401 || status == 403) {
            return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "The AI provider credentials or permissions are not configured correctly.");
        }
        return new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                "The AI provider could not complete the request (HTTP " + status + ")");
    }

    private void logProviderError(int status, String body) {
        String safeBody = body == null ? "" : body.replace('\n', ' ').replace('\r', ' ');
        if (safeBody.length() > 1500) safeBody = safeBody.substring(0, 1500) + "... [truncated]";
        log.error("Groq API returned HTTP {}. Provider response: {}", status, safeBody);
    }

    private void sleep(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "AI request interrupted");
        }
    }

    private static final class UpstreamStatusException extends RuntimeException {
        private final int status;
        private UpstreamStatusException(int status) { this.status = status; }
    }
}
