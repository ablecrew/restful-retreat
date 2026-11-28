package com.restfulretreat.api.bookings.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

public record OwnerBookingResponse(
        UUID id,
        String bookingReference,
        String status,
        String bookingScope,
        LocalDate checkIn,
        LocalDate checkOut,
        Integer guestsCount,
        BigDecimal totalAmount,
        String currency,
        OffsetDateTime createdAt,
        PropertySummary property,
        GuestSummary guest
) {
    public record PropertySummary(
            UUID id,
            String name,
            String city,
            String country
    ) {}

    public record GuestSummary(
            UUID id,
            String firstName,
            String lastName,
            String email,
            String phoneNumber
    ) {}
}
