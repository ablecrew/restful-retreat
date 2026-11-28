
package com.restfulretreat.api.bookings.controller;

import com.restfulretreat.api.bookings.dto.BookingResponse;
import com.restfulretreat.api.bookings.dto.CreateBookingRequest;
import com.restfulretreat.api.bookings.service.BookingService;
import com.restfulretreat.api.bookings.dto.CancelBookingRequest;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/bookings")
public class BookingController {

    private final BookingService bookingService;

    public BookingController(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BookingResponse createBooking(
            Authentication authentication,
            @Valid @RequestBody CreateBookingRequest request
    ) {
        return bookingService.createBooking(
                authentication.getName(),
                request
        );
    }

    @GetMapping
    public List<BookingResponse> getMyBookings(
            Authentication authentication
    ) {
        return bookingService.getMyBookings(
                authentication.getName()
        );
    }

    @GetMapping("/{bookingId}")
    public BookingResponse getMyBooking(
            Authentication authentication,
            @PathVariable UUID bookingId
    ) {
        return bookingService.getMyBooking(
                authentication.getName(),
                bookingId
        );
    }


    @PostMapping("/{bookingId}/cancel")
    public BookingResponse cancelBooking(
            Authentication authentication,
            @PathVariable UUID bookingId,
            @Valid @RequestBody(required = false) CancelBookingRequest request
    ) {
        return bookingService.cancelBooking(
                authentication.getName(),
                bookingId,
                request
        );
    }

}
