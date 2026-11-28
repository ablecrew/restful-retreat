package com.restfulretreat.api.payments.controller;

import com.restfulretreat.api.payments.dto.CreatePaymentRequest;
import com.restfulretreat.api.payments.dto.PaymentResponse;
import com.restfulretreat.api.payments.service.PaymentService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class PaymentController {

    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @PostMapping("/bookings/{bookingId}/payments")
    @ResponseStatus(HttpStatus.CREATED)
    public PaymentResponse createPayment(
            @PathVariable UUID bookingId,
            @Valid @RequestBody CreatePaymentRequest request,
            Authentication authentication
    ) {
        return paymentService.createPayment(
                bookingId,
                authentication.getName(),
                request
        );
    }

    @PostMapping("/payments/{paymentId}/reconcile")
    public PaymentResponse reconcilePayment(
            @PathVariable UUID paymentId,
            Authentication authentication
    ) {
        return paymentService.reconcilePayment(
                paymentId,
                authentication.getName()
        );
    }

    @GetMapping("/payments/{paymentId}")
    public PaymentResponse getPayment(
            @PathVariable UUID paymentId,
            Authentication authentication
    ) {
        return paymentService.getPayment(
                paymentId,
                authentication.getName()
        );
    }

    @GetMapping("/bookings/{bookingId}/payments")
    public List<PaymentResponse> getBookingPayments(
            @PathVariable UUID bookingId,
            Authentication authentication
    ) {
        return paymentService.getBookingPayments(
                bookingId,
                authentication.getName()
        );
    }
}