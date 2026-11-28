package com.restfulretreat.api.bookings.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record OwnerBookingDetailResponse(
        OwnerBookingResponse booking,
        BigDecimal nightlyRate,
        String specialRequests,
        String cancellationReason,
        OffsetDateTime confirmedAt,
        OffsetDateTime cancelledAt,
        RoomSummary room,
        List<OwnerBookingPaymentResponse> payments
) {
    public record RoomSummary(
            UUID id,
            String name,
            String roomType
    ) {}
}
