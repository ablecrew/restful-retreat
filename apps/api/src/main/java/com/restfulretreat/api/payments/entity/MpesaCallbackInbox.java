package com.restfulretreat.api.payments.entity;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "mpesa_callback_inbox")
public class MpesaCallbackInbox {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "checkout_request_id", nullable = false, unique = true, length = 255)
    private String checkoutRequestId;

    @Column(name = "merchant_request_id", length = 255)
    private String merchantRequestId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "payload", nullable = false, columnDefinition = "jsonb")
    private JsonNode payload;

    @Column(name = "processing_status", nullable = false, length = 20)
    private String processingStatus = "RECEIVED";

    @Column(nullable = false)
    private int attempts;

    @Column(name = "last_error", columnDefinition = "text")
    private String lastError;

    @Column(name = "received_at", nullable = false)
    private OffsetDateTime receivedAt;

    @Column(name = "processed_at")
    private OffsetDateTime processedAt;

    protected MpesaCallbackInbox() {}

    public MpesaCallbackInbox(String checkoutRequestId, String merchantRequestId, JsonNode payload) {
        this.checkoutRequestId = checkoutRequestId;
        this.merchantRequestId = merchantRequestId;
        this.payload = payload;
        this.processingStatus = "RECEIVED";
        this.attempts = 0;
        this.receivedAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public String getCheckoutRequestId() { return checkoutRequestId; }
    public String getMerchantRequestId() { return merchantRequestId; }
    public JsonNode getPayload() { return payload; }
    public String getProcessingStatus() { return processingStatus; }
    public int getAttempts() { return attempts; }
    public String getLastError() { return lastError; }
    public OffsetDateTime getReceivedAt() { return receivedAt; }
    public OffsetDateTime getProcessedAt() { return processedAt; }
    public void setPayload(JsonNode payload) { this.payload = payload; }
    public void setMerchantRequestId(String value) { this.merchantRequestId = value; }
    public void setProcessingStatus(String value) { this.processingStatus = value; }
    public void setAttempts(int value) { this.attempts = value; }
    public void setLastError(String value) { this.lastError = value; }
    public void setProcessedAt(OffsetDateTime value) { this.processedAt = value; }
}
