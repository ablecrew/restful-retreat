package com.restfulretreat.api.bookings.controller;

import com.restfulretreat.api.bookings.dto.OwnerBookingDetailResponse;
import com.restfulretreat.api.bookings.dto.OwnerBookingResponse;
import com.restfulretreat.api.bookings.dto.OwnerBookingStatsResponse;
import com.restfulretreat.api.bookings.service.OwnerBookingService;
import org.springframework.data.domain.Page;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/owner")
@PreAuthorize("hasRole('OWNER')")
public class OwnerBookingController {

    private final OwnerBookingService ownerBookingService;

    public OwnerBookingController(OwnerBookingService ownerBookingService) {
        this.ownerBookingService = ownerBookingService;
    }

    /**
     * from/to filter by the booking's check-in date, not by creation/payment date.
     */
    @GetMapping("/bookings")
    public Page<OwnerBookingResponse> getBookings(
            Authentication authentication,
            @RequestParam(required = false) UUID propertyId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ownerBookingService.getBookings(
                authentication.getName(), propertyId, status, from, to, page, size);
    }

    @GetMapping("/bookings/{bookingId}")
    public OwnerBookingDetailResponse getBooking(
            Authentication authentication,
            @PathVariable UUID bookingId
    ) {
        return ownerBookingService.getBooking(authentication.getName(), bookingId);
    }

    @GetMapping("/stats")
    public OwnerBookingStatsResponse getStats(Authentication authentication) {
        return ownerBookingService.getStats(authentication.getName());
    }
}
