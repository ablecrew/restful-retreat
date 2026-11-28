package com.restfulretreat.api.admin.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

public record AdminPaymentResponse(
        UUID id,
        UUID bookingId,
        String bookingReference,
        UUID guestId,
        UUID propertyId,
        String propertyName,
        String provider,
        String providerReference,
        String status,
        BigDecimal amount,
        String currency,
        String paymentMethod,
        String transactionReference,
        String failureReason,
        OffsetDateTime initiatedAt,
        OffsetDateTime completedAt,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {}
