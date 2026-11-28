
package com.restfulretreat.api.bookings.dto;

import jakarta.validation.constraints.Size;

public record CancelBookingRequest(
        @Size(max = 5000, message = "Cancellation reason must not exceed 5000 characters")
        String cancellationReason
) {
}
