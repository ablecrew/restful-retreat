
package com.restfulretreat.api.bookings.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.UUID;

public record CreateBookingRequest(

        @NotNull
        UUID propertyId,

        UUID roomId,

        @NotNull
        @Size(max = 20)
        String bookingScope,

        @NotNull
        LocalDate checkIn,

        @NotNull
        LocalDate checkOut,

        @NotNull
        @Min(1)
        Integer guestsCount,

        @Size(max = 5000)
        String specialRequests

) {
}
