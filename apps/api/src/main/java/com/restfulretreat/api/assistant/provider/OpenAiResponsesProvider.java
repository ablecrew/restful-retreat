package com.restfulretreat.api.assistant.provider;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Component
public class OpenAiResponsesProvider {
    private static final Logger log = LoggerFactory.getLogger(OpenAiResponsesProvider.class);
    private static final int MAX_LOGGED_ERROR_BODY_LENGTH = 1500;

    private final RestClient restClient;
    private final String apiKey;
    private final String model;

    public OpenAiResponsesProvider(
            RestClient.Builder builder,
            @Value("${OPENAI_API_KEY:}") String apiKey,
            @Value("${OPENAI_BASE_URL:https://api.openai.com/v1}") String baseUrl,
            @Value("${OPENAI_MODEL:gpt-5-mini}") String model) {
        this.apiKey = apiKey;
        this.model = model;
        this.restClient = builder.baseUrl(baseUrl).build();
    }

    public String generateReply(String instructions, List<Map<String, String>> history) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "The assistant service is not configured");
        }

        List<Map<String, String>> input = new ArrayList<>();
        input.add(Map.of("role", "developer", "content", instructions));
        input.addAll(history);

        Map<String, Object> request = Map.of(
                "model", model,
                "input", input,
                "store", false);

        try {
            Map<?, ?> response = restClient.post()
                    .uri("/responses")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(Map.class);

            if (response == null) {
                throw new IllegalStateException("Empty response from AI provider");
            }

            Object output = response.get("output");
            if (output instanceof List<?> items) {
                for (Object item : items) {
                    if (!(item instanceof Map<?, ?> itemMap)
                            || !"message".equals(itemMap.get("type"))) {
                        continue;
                    }

                    Object content = itemMap.get("content");
                    if (content instanceof List<?> parts) {
                        for (Object part : parts) {
                            if (part instanceof Map<?, ?> partMap
                                    && "output_text".equals(partMap.get("type"))) {
                                Object text = partMap.get("text");
                                if (text instanceof String value && !value.isBlank()) {
                                    return value.trim();
                                }
                            }
                        }
                    }
                }
            }

            throw new IllegalStateException("AI provider returned no text output");
        } catch (RestClientResponseException ex) {
            // Log provider diagnostics server-side, but never expose them to the API client.
            // Do not log request headers, the API key, or the submitted conversation.
            String responseBody = ex.getResponseBodyAsString();
            if (responseBody.length() > MAX_LOGGED_ERROR_BODY_LENGTH) {
                responseBody = responseBody.substring(0, MAX_LOGGED_ERROR_BODY_LENGTH) + "... [truncated]";
            }
            responseBody = responseBody.replace('\n', ' ').replace('\r', ' ');

            log.error("OpenAI Responses API returned HTTP {}. Provider error: {}",
                    ex.getStatusCode(), responseBody);
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "The assistant provider could not complete the request");
        } catch (ResponseStatusException ex) {
            throw ex;
        } catch (Exception ex) {
            // Includes connection, timeout, and response-deserialization failures.
            log.error("OpenAI Responses API call failed. Exception type: {}",
                    ex.getClass().getSimpleName(), ex);
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "The assistant provider is temporarily unavailable");
        }
    }
}
