
package com.restfulretreat.api.payments.mpesa;

import com.fasterxml.jackson.annotation.JsonProperty;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Base64;

@Component
public class DarajaClient {

    private static final DateTimeFormatter TIMESTAMP_FORMAT =
            DateTimeFormatter.ofPattern("yyyyMMddHHmmss");

    private static final long TOKEN_EXPIRY_BUFFER_SECONDS = 60;

    private final RestClient restClient;
    private final MpesaProperties properties;

    private volatile String cachedAccessToken;
    private volatile Instant tokenExpiresAt = Instant.EPOCH;

    public DarajaClient(
            RestClient.Builder builder,
            MpesaProperties properties
    ) {
        this.restClient = builder
                .baseUrl(properties.baseUrl())
                .build();
        this.properties = properties;
    }

    public StkPushResponse initiateStkPush(
            String phoneNumber,
            BigDecimal amount,
            String accountReference,
            String transactionDescription
    ) {
        validateConfiguration();

        String normalizedPhone = normalizeKenyanPhoneNumber(phoneNumber);
        int wholeShillingAmount = validateAmount(amount);

        String timestamp = LocalDateTime.now()
                .format(TIMESTAMP_FORMAT);

        String password = generatePassword(timestamp);

        StkPushRequest request = new StkPushRequest(
                properties.shortcode(),
                password,
                timestamp,
                properties.transactionType(),
                wholeShillingAmount,
                normalizedPhone,
                properties.shortcode(),
                normalizedPhone,
                properties.callbackUrl(),
                accountReference,
                transactionDescription
        );

        StkPushResponse response = restClient.post()
                .uri("/mpesa/stkpush/v1/processrequest")
                .header(
                        HttpHeaders.AUTHORIZATION,
                        "Bearer " + obtainAccessToken()
                )
                .contentType(MediaType.APPLICATION_JSON)
                .body(request)
                .retrieve()
                .body(StkPushResponse.class);

        if (response == null) {
            throw new IllegalStateException(
                    "Daraja returned an empty STK Push response."
            );
        }

        return response;
    }

    public StkQueryResponse queryStkPush(String checkoutRequestId) {
        validateConfiguration();

        if (checkoutRequestId == null || checkoutRequestId.isBlank()) {
            throw new IllegalArgumentException(
                    "Checkout request ID is required."
            );
        }

        String timestamp = LocalDateTime.now()
                .format(TIMESTAMP_FORMAT);

        StkQueryRequest request = new StkQueryRequest(
                properties.shortcode(),
                generatePassword(timestamp),
                timestamp,
                checkoutRequestId.trim()
        );

        StkQueryResponse response = restClient.post()
                .uri("/mpesa/stkpushquery/v1/query")
                .header(
                        HttpHeaders.AUTHORIZATION,
                        "Bearer " + obtainAccessToken()
                )
                .contentType(MediaType.APPLICATION_JSON)
                .body(request)
                .retrieve()
                .body(StkQueryResponse.class);

        if (response == null) {
            throw new IllegalStateException(
                    "Daraja returned an empty STK Query response."
            );
        }

        return response;
    }

    private String obtainAccessToken() {
        Instant now = Instant.now();

        if (cachedAccessToken != null
                && now.isBefore(tokenExpiresAt)) {
            return cachedAccessToken;
        }

        synchronized (this) {
            now = Instant.now();

            if (cachedAccessToken != null
                    && now.isBefore(tokenExpiresAt)) {
                return cachedAccessToken;
            }

            String credentials = properties.consumerKey()
                    + ":"
                    + properties.consumerSecret();

            String encodedCredentials = Base64.getEncoder()
                    .encodeToString(
                            credentials.getBytes(StandardCharsets.UTF_8)
                    );

            TokenResponse response = restClient.get()
                    .uri("/oauth/v1/generate?grant_type=client_credentials")
                    .header(
                            HttpHeaders.AUTHORIZATION,
                            "Basic " + encodedCredentials
                    )
                    .retrieve()
                    .body(TokenResponse.class);

            if (response == null
                    || response.accessToken() == null
                    || response.accessToken().isBlank()) {
                throw new IllegalStateException(
                        "Daraja did not return a valid access token."
                );
            }

            long expiresIn = parseTokenExpiry(response.expiresIn());

            cachedAccessToken = response.accessToken();
            tokenExpiresAt = Instant.now().plusSeconds(
                    Math.max(1, expiresIn - TOKEN_EXPIRY_BUFFER_SECONDS)
            );

            return cachedAccessToken;
        }
    }

    private long parseTokenExpiry(String expiresIn) {
        if (expiresIn == null || expiresIn.isBlank()) {
            // Daraja commonly returns a 3600-second token lifetime.
            return 3600;
        }

        try {
            return Long.parseLong(expiresIn);
        } catch (NumberFormatException exception) {
            throw new IllegalStateException(
                    "Daraja returned an invalid token expiry value."
            );
        }
    }

    private String generatePassword(String timestamp) {
        String rawPassword = properties.shortcode()
                + properties.passkey()
                + timestamp;

        return Base64.getEncoder().encodeToString(
                rawPassword.getBytes(StandardCharsets.UTF_8)
        );
    }

    private String normalizeKenyanPhoneNumber(String phoneNumber) {
        if (phoneNumber == null || phoneNumber.isBlank()) {
            throw new IllegalArgumentException(
                    "A phone number is required for M-Pesa."
            );
        }

        String phone = phoneNumber.trim()
                .replaceAll("[\\s()-]", "");

        if (phone.startsWith("+")) {
            phone = phone.substring(1);
        }

        if (phone.startsWith("0")) {
            phone = "254" + phone.substring(1);
        }

        if (!phone.matches("254[71]\\d{8}")) {
            throw new IllegalArgumentException(
                    "Enter a valid Kenyan mobile number, for example 0712345678."
            );
        }

        return phone;
    }

    private int validateAmount(BigDecimal amount) {
        if (amount == null || amount.signum() <= 0) {
            throw new IllegalArgumentException(
                    "Payment amount must be greater than zero."
            );
        }

        try {
            return amount.intValueExact();
        } catch (ArithmeticException exception) {
            throw new IllegalArgumentException(
                    "M-Pesa STK Push requires a positive whole-shilling amount.",
                    exception
            );
        }
    }

    private void validateConfiguration() {
        if (properties.baseUrl() == null
                || properties.baseUrl().isBlank()
                || properties.consumerKey() == null
                || properties.consumerKey().isBlank()
                || properties.consumerSecret() == null
                || properties.consumerSecret().isBlank()
                || properties.shortcode() == null
                || properties.shortcode().isBlank()
                || properties.passkey() == null
                || properties.passkey().isBlank()
                || properties.callbackUrl() == null
                || properties.callbackUrl().isBlank()
                || properties.transactionType() == null
                || properties.transactionType().isBlank()) {
            throw new IllegalStateException(
                    "Daraja configuration is incomplete."
            );
        }
    }

    public record TokenResponse(
            @JsonProperty("access_token")
            String accessToken,

            @JsonProperty("expires_in")
            String expiresIn
    ) {
    }

    public record StkPushRequest(
            @JsonProperty("BusinessShortCode")
            String businessShortCode,

            @JsonProperty("Password")
            String password,

            @JsonProperty("Timestamp")
            String timestamp,

            @JsonProperty("TransactionType")
            String transactionType,

            @JsonProperty("Amount")
            int amount,

            @JsonProperty("PartyA")
            String partyA,

            @JsonProperty("PartyB")
            String partyB,

            @JsonProperty("PhoneNumber")
            String phoneNumber,

            @JsonProperty("CallBackURL")
            String callbackUrl,

            @JsonProperty("AccountReference")
            String accountReference,

            @JsonProperty("TransactionDesc")
            String transactionDescription
    ) {
    }

    public record StkPushResponse(
            @JsonProperty("MerchantRequestID")
            String merchantRequestId,

            @JsonProperty("CheckoutRequestID")
            String checkoutRequestId,

            @JsonProperty("ResponseCode")
            String responseCode,

            @JsonProperty("ResponseDescription")
            String responseDescription,

            @JsonProperty("CustomerMessage")
            String customerMessage
    ) {
    }

    public record StkQueryRequest(
            @JsonProperty("BusinessShortCode")
            String businessShortCode,

            @JsonProperty("Password")
            String password,

            @JsonProperty("Timestamp")
            String timestamp,

            @JsonProperty("CheckoutRequestID")
            String checkoutRequestId
    ) {
    }

    public record StkQueryResponse(
            @JsonProperty("ResponseCode")
            String responseCode,

            @JsonProperty("ResponseDescription")
            String responseDescription,

            @JsonProperty("MerchantRequestID")
            String merchantRequestId,

            @JsonProperty("CheckoutRequestID")
            String checkoutRequestId,

            @JsonProperty("ResultCode")
            String resultCode,

            @JsonProperty("ResultDesc")
            String resultDescription
    ) {
    }
}
