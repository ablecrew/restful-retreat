
package com.restfulretreat.api.payments.paystack;

import com.restfulretreat.api.bookings.entity.Booking;
import com.restfulretreat.api.bookings.repository.BookingRepository;
import com.restfulretreat.api.payments.entity.Payment;
import com.restfulretreat.api.payments.repository.PaymentRepository;
import com.restfulretreat.api.payments.service.PaymentNotificationService;
import com.restfulretreat.api.properties.repository.PropertyRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class PaystackPaymentResultProcessor {

    private final PaymentRepository payments;
    private final BookingRepository bookings;
    private final PropertyRepository properties;
    private final PaymentNotificationService paymentNotifications;

    public PaystackPaymentResultProcessor(
            PaymentRepository payments,
            BookingRepository bookings,
            PropertyRepository properties,
            PaymentNotificationService paymentNotifications
    ) {
        this.payments = payments;
        this.bookings = bookings;
        this.properties = properties;
        this.paymentNotifications = paymentNotifications;
    }

    @Transactional
    public void markSuccessful(
            UUID paymentId,
            String transactionId,
            String verifiedChannel
    ) {
        String paymentMethod = switch (
                verifiedChannel == null ? "" : verifiedChannel.toLowerCase(Locale.ROOT)
                ) {
            case "card" -> "CARD";
            case "mobile_money" -> "MOBILE_MONEY";
            default -> throw new IllegalArgumentException(
                    "Unsupported Paystack transaction channel"
            );
        };

        Payment initial = payments.findById(paymentId).orElseThrow();
        Booking initialBooking = bookings.findById(initial.getBookingId()).orElseThrow();

        properties.findByIdForUpdate(initialBooking.getPropertyId()).orElseThrow();
        Booking booking = bookings.findByIdForUpdate(initialBooking.getId()).orElseThrow();
        Payment payment = payments.findByIdForUpdate(paymentId).orElseThrow();

        if (!"PAYSTACK".equals(payment.getProvider())) {
            throw new IllegalStateException("Payment provider mismatch");
        }

        if ("SUCCESS".equals(payment.getStatus())
                || "CANCELLED".equals(payment.getStatus())
                || "REFUNDED".equals(payment.getStatus())) {
            return;
        }

        OffsetDateTime now = OffsetDateTime.now();

        boolean duplicate = payments.existsByBookingIdAndStatusIn(
                payment.getBookingId(), List.of("SUCCESS")
        );

        payment.setPaymentMethod(paymentMethod);
        payment.setStatus("SUCCESS");
        payment.setTransactionReference(transactionId);
        payment.setCompletedAt(now);

        if (duplicate) {
            payment.setFailureReason(
                    "Duplicate successful payment detected; manual refund/reconciliation required."
            );
        } else if ("PENDING".equals(booking.getStatus())) {
            booking.setStatus("CONFIRMED");
            booking.setConfirmedAt(now);
            bookings.save(booking);
            payment.setFailureReason(null);

            payments.save(payment);

            paymentNotifications.queuePaymentConfirmedNotifications(payment, booking);
            return;
        } else if ("CONFIRMED".equals(booking.getStatus())) {
            payment.setFailureReason(null);
        } else {
            payment.setFailureReason(
                    "Payment succeeded after booking was no longer pending; "
                            + "manual reconciliation/refund required."
            );
        }

        payments.save(payment);
    }
}
