
package com.restfulretreat.api.bookings.controller;

import com.restfulretreat.api.bookings.dto.AvailabilityResponse;
import com.restfulretreat.api.bookings.service.BookingService;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/properties")
public class AvailabilityController {

    private final BookingService bookingService;

    public AvailabilityController(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    @GetMapping("/{propertyId}/availability")
    public List<AvailabilityResponse> getAvailability(
            @PathVariable UUID propertyId,

            @RequestParam
            @NotNull
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate checkIn,

            @RequestParam
            @NotNull
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate checkOut,

            @RequestParam
            @Min(1)
            Integer guests,

            @RequestParam
            String bookingScope,

            @RequestParam(required = false)
            UUID roomId
    ) {
        return bookingService.getAvailability(
                propertyId,
                checkIn,
                checkOut,
                guests,
                bookingScope,
                roomId
        );
    }
}
