package com.restfulretreat.api.bookings.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

public record OwnerBookingPaymentResponse(
        UUID id,
        String provider,
        String status,
        BigDecimal amount,
        String currency,
        String paymentMethod,
        String transactionReference,
        OffsetDateTime initiatedAt,
        OffsetDateTime completedAt,
        OffsetDateTime createdAt
) {}
