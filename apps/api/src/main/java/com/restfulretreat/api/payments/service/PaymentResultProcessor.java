
package com.restfulretreat.api.payments.service;

import com.restfulretreat.api.bookings.entity.Booking;
import com.restfulretreat.api.bookings.repository.BookingRepository;
import com.restfulretreat.api.payments.entity.Payment;
import com.restfulretreat.api.payments.repository.PaymentRepository;
import com.restfulretreat.api.properties.repository.PropertyRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class PaymentResultProcessor {

    private final PaymentRepository paymentRepository;
    private final BookingRepository bookingRepository;
    private final PropertyRepository propertyRepository;
    private final PaymentNotificationService paymentNotifications;

    public PaymentResultProcessor(
            PaymentRepository paymentRepository,
            BookingRepository bookingRepository,
            PropertyRepository propertyRepository,
            PaymentNotificationService paymentNotifications
    ) {
        this.paymentRepository = paymentRepository;
        this.bookingRepository = bookingRepository;
        this.propertyRepository = propertyRepository;
        this.paymentNotifications = paymentNotifications;
    }

    @Transactional
    public void processResult(
            UUID paymentId,
            String resultCode,
            String resultDescription,
            BigDecimal callbackAmount,
            String receiptNumber
    ) {
        Payment initialPayment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Payment not found"
                ));

        Booking initialBooking = bookingRepository.findById(initialPayment.getBookingId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Booking not found"
                ));

        propertyRepository.findByIdForUpdate(initialBooking.getPropertyId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Property not found"
                ));

        Booking booking = bookingRepository.findByIdForUpdate(initialBooking.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Booking not found"
                ));

        Payment payment = paymentRepository.findByIdForUpdate(paymentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Payment not found"
                ));

        if (!"MPESA".equals(payment.getProvider())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Payment provider mismatch"
            );
        }

        if ("SUCCESS".equals(payment.getStatus())
                || "CANCELLED".equals(payment.getStatus())
                || "REFUNDED".equals(payment.getStatus())) {
            return;
        }

        OffsetDateTime now = OffsetDateTime.now();

        if (!"0".equals(resultCode)) {
            payment.setStatus("FAILED");
            payment.setFailureReason(
                    resultDescription == null || resultDescription.isBlank()
                            ? "M-Pesa transaction was not successful"
                            : resultDescription
            );
            payment.setCompletedAt(now);
            paymentRepository.save(payment);
            return;
        }

        if (callbackAmount == null || receiptNumber == null || receiptNumber.isBlank()) {
            throw new IllegalArgumentException(
                    "Successful M-Pesa callback is missing amount or receipt number"
            );
        }

        if (callbackAmount.compareTo(payment.getAmount()) != 0) {
            payment.setStatus("FAILED");
            payment.setFailureReason(
                    "M-Pesa callback amount does not match the booking payment amount; "
                            + "manual reconciliation required."
            );
            payment.setCompletedAt(now);
            paymentRepository.save(payment);
            return;
        }

        boolean anotherSuccessfulPayment = paymentRepository
                .existsByBookingIdAndStatusIn(
                        payment.getBookingId(), List.of("SUCCESS")
                );

        if (anotherSuccessfulPayment) {
            payment.setStatus("SUCCESS");
            payment.setTransactionReference(receiptNumber.trim());
            payment.setCompletedAt(now);
            payment.setFailureReason(
                    "Duplicate successful payment detected. Do not confirm again; "
                            + "manual refund/reconciliation required."
            );
            paymentRepository.save(payment);
            return;
        }

        payment.setStatus("SUCCESS");
        payment.setTransactionReference(receiptNumber.trim());
        payment.setCompletedAt(now);

        if ("PENDING".equals(booking.getStatus())) {
            booking.setStatus("CONFIRMED");
            booking.setConfirmedAt(now);
            bookingRepository.save(booking);
            payment.setFailureReason(null);

            paymentRepository.save(payment);

            paymentNotifications.queuePaymentConfirmedNotifications(payment, booking);
            return;
        }

        if ("CONFIRMED".equals(booking.getStatus())) {
            payment.setFailureReason(null);
        } else {
            payment.setFailureReason(
                    "Payment succeeded after the booking was no longer pending; "
                            + "manual reconciliation or refund is required."
            );
        }

        paymentRepository.save(payment);
    }
}
