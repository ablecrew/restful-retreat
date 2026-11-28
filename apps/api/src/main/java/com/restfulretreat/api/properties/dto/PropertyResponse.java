
package com.restfulretreat.api.properties.dto;

import java.math.BigDecimal;
import java.time.LocalTime;
import java.util.UUID;
import java.util.List;
import com.restfulretreat.api.media.dto.ImageResponse;

public record PropertyResponse(
        UUID id,
        String name,
        String description,
        String propertyType,
        String city,
        String county,
        String country,
        String addressLine,
        BigDecimal latitude,
        BigDecimal longitude,
        String currency,
        LocalTime checkInTime,
        LocalTime checkOutTime,
        Integer maxGuests,
        BigDecimal wholePropertyPricePerNight,
        List<ImageResponse> images
) {}
