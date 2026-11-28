
package com.restfulretreat.api.bookings.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record AvailabilityResponse(
        UUID propertyId,
        UUID roomId,
        String roomName,
        String bookingScope,
        LocalDate checkIn,
        LocalDate checkOut,
        Integer guestsCount,
        boolean available,
        Integer availableUnits,
        BigDecimal nightlyRate,
        String currency
) {
}
