package com.restfulretreat.api.admin.dto;

import java.math.BigDecimal;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.UUID;

public record AdminPropertyResponse(
        UUID id,
        UUID ownerId,
        String name,
        String description,
        String propertyType,
        String status,
        String addressLine,
        String city,
        String county,
        String country,
        String postalCode,
        BigDecimal latitude,
        BigDecimal longitude,
        String currency,
        LocalTime checkInTime,
        LocalTime checkOutTime,
        Integer maxGuests,
        BigDecimal wholePropertyPricePerNight,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {}
