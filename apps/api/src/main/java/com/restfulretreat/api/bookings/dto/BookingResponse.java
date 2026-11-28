
package com.restfulretreat.api.bookings.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

public record BookingResponse(
        UUID id,
        String bookingReference,
        UUID propertyId,
        UUID roomId,
        String bookingScope,
        String status,
        LocalDate checkIn,
        LocalDate checkOut,
        Integer guestsCount,
        BigDecimal nightlyRate,
        BigDecimal totalAmount,
        String currency,
        String specialRequests,
        OffsetDateTime createdAt
) {
}
