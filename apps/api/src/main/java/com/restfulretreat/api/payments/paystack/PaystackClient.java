package com.restfulretreat.api.payments.paystack;

import tools.jackson.databind.JsonNode;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Component
public class PaystackClient {

    private final RestClient restClient;
    private final PaystackProperties properties;

    public PaystackClient(RestClient.Builder builder, PaystackProperties properties) {
        this.properties = properties;

        String baseUrl = properties.baseUrl() == null || properties.baseUrl().isBlank()
                ? "https://api.paystack.co"
                : properties.baseUrl();

        this.restClient = builder
                .baseUrl(baseUrl)
                .defaultHeader(
                        HttpHeaders.AUTHORIZATION,
                        "Bearer " + (properties.secretKey() == null ? "" : properties.secretKey())
                )
                .defaultHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .build();
    }

    private void requireConfigured() {
        if (properties.secretKey() == null || properties.secretKey().isBlank()) {
            throw new IllegalStateException("PAYSTACK_SECRET_KEY is not configured");
        }
    }

    public InitializeResponse initializeTransaction(
            String email,
            BigDecimal amount,
            String currency,
            String reference,
            String paymentMethod
    ) {
        requireConfigured();

        if (properties.callbackUrl() == null || properties.callbackUrl().isBlank()) {
            throw new IllegalStateException("PAYSTACK_CALLBACK_URL is not configured");
        }
        if (email == null || email.isBlank()) {
            throw new IllegalArgumentException("Customer email is required");
        }
        if (amount == null || amount.signum() <= 0) {
            throw new IllegalArgumentException("Payment amount must be positive");
        }
        if (!"KES".equalsIgnoreCase(currency)) {
            throw new IllegalArgumentException("Only KES payments are currently supported");
        }

        List<String> channels = switch (
                paymentMethod == null ? "" : paymentMethod.toUpperCase(Locale.ROOT)
                ) {
            case "CARD" -> List.of("card");
            case "MOBILE_MONEY" -> List.of("mobile_money");
            default -> throw new IllegalArgumentException(
                    "Unsupported Paystack payment method"
            );
        };

        long subunitAmount = amount.movePointRight(2).longValueExact();

        Map<String, Object> body = new HashMap<>();
        body.put("email", email);
        body.put("amount", subunitAmount);
        body.put("currency", currency.toUpperCase(Locale.ROOT));
        body.put("reference", reference);
        body.put("callback_url", properties.callbackUrl());
        body.put("channels", channels);

        JsonNode response = restClient.post()
                .uri("/transaction/initialize")
                .body(body)
                .retrieve()
                .body(JsonNode.class);

        if (response == null || !response.path("status").asBoolean(false)) {
            throw new IllegalStateException("Paystack transaction initialization failed");
        }

        JsonNode data = response.path("data");
        String authorizationUrl = data.path("authorization_url").asText(null);
        String returnedReference = data.path("reference").asText(null);
        String accessCode = data.path("access_code").asText(null);

        if (authorizationUrl == null || returnedReference == null || accessCode == null) {
            throw new IllegalStateException(
                    "Paystack returned an incomplete initialization response"
            );
        }

        return new InitializeResponse(authorizationUrl, accessCode, returnedReference);
    }

    public VerifiedTransaction verifyTransaction(String reference) {
        requireConfigured();

        JsonNode response = restClient.get()
                .uri("/transaction/verify/{reference}", reference)
                .retrieve()
                .body(JsonNode.class);

        if (response == null || !response.path("status").asBoolean(false)) {
            throw new IllegalStateException("Paystack transaction verification failed");
        }

        JsonNode data = response.path("data");

        return new VerifiedTransaction(
                data.path("reference").asText(null),
                data.path("status").asText(null),
                data.path("currency").asText(null),
                data.path("amount").asLong(-1),
                data.path("id").asLong(-1),
                data.path("channel").asText(null)
        );
    }

    public record InitializeResponse(
            String authorizationUrl,
            String accessCode,
            String reference
    ) {
    }

    public record VerifiedTransaction(
            String reference,
            String status,
            String currency,
            long amount,
            long transactionId,
            String channel
    ) {
    }
}
