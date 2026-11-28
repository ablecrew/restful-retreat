
package com.restfulretreat.api.payments.service;

import com.restfulretreat.api.bookings.entity.Booking;
import com.restfulretreat.api.bookings.repository.BookingRepository;
import com.restfulretreat.api.payments.entity.Payment;
import com.restfulretreat.api.payments.paystack.PaystackPaymentResultProcessor;
import com.restfulretreat.api.payments.repository.PaymentRepository;
import com.restfulretreat.api.properties.entity.Property;
import com.restfulretreat.api.properties.repository.PropertyRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PaymentResultProcessorNotificationTest {

    @Mock private PaymentRepository paymentRepository;
    @Mock private BookingRepository bookingRepository;
    @Mock private PropertyRepository propertyRepository;
    @Mock private PaymentNotificationService paymentNotifications;

    @Mock private Payment payment;
    @Mock private Booking booking;
    @Mock private Property property;

    private UUID paymentId;
    private UUID bookingId;
    private UUID propertyId;

    private PaystackPaymentResultProcessor paystackProcessor;
    private PaymentResultProcessor mpesaProcessor;

    @BeforeEach
    void setUp() {
        paymentId = UUID.randomUUID();
        bookingId = UUID.randomUUID();
        propertyId = UUID.randomUUID();

        paystackProcessor = new PaystackPaymentResultProcessor(
                paymentRepository,
                bookingRepository,
                propertyRepository,
                paymentNotifications
        );

        mpesaProcessor = new PaymentResultProcessor(
                paymentRepository,
                bookingRepository,
                propertyRepository,
                paymentNotifications
        );

        when(payment.getBookingId()).thenReturn(bookingId);
        when(booking.getId()).thenReturn(bookingId);
        when(booking.getPropertyId()).thenReturn(propertyId);

        when(paymentRepository.findById(paymentId))
                .thenReturn(Optional.of(payment));

        when(bookingRepository.findById(bookingId))
                .thenReturn(Optional.of(booking));

        when(propertyRepository.findByIdForUpdate(propertyId))
                .thenReturn(Optional.of(property));

        when(bookingRepository.findByIdForUpdate(bookingId))
                .thenReturn(Optional.of(booking));

        when(paymentRepository.findByIdForUpdate(paymentId))
                .thenReturn(Optional.of(payment));
    }

    @Test
    void paystackSuccessConfirmsBookingAndQueuesNotifications() {
        when(payment.getProvider()).thenReturn("PAYSTACK");
        when(payment.getStatus()).thenReturn("PENDING");
        when(booking.getStatus()).thenReturn("PENDING");

        when(paymentRepository.existsByBookingIdAndStatusIn(
                eq(bookingId), anyList()
        )).thenReturn(false);

        paystackProcessor.markSuccessful(
                paymentId,
                "PAYSTACK-TEST-REFERENCE",
                "card"
        );

        verify(booking).setStatus("CONFIRMED");
        verify(bookingRepository).save(booking);

        verify(payment).setStatus("SUCCESS");
        verify(payment).setTransactionReference("PAYSTACK-TEST-REFERENCE");
        verify(paymentRepository).save(payment);

        verify(paymentNotifications)
                .queuePaymentConfirmedNotifications(payment, booking);
    }

    @Test
    void mpesaSuccessConfirmsBookingAndQueuesNotifications() {
        when(payment.getProvider()).thenReturn("MPESA");
        when(payment.getStatus()).thenReturn("PENDING");
        when(payment.getAmount()).thenReturn(new BigDecimal("16500.00"));
        when(booking.getStatus()).thenReturn("PENDING");

        when(paymentRepository.existsByBookingIdAndStatusIn(
                eq(bookingId), anyList()
        )).thenReturn(false);

        mpesaProcessor.processResult(
                paymentId,
                "0",
                "Success",
                new BigDecimal("16500.00"),
                "TEST-MPESA-RECEIPT"
        );

        verify(booking).setStatus("CONFIRMED");
        verify(bookingRepository).save(booking);

        verify(payment).setStatus("SUCCESS");
        verify(payment).setTransactionReference("TEST-MPESA-RECEIPT");
        verify(paymentRepository).save(payment);

        verify(paymentNotifications)
                .queuePaymentConfirmedNotifications(payment, booking);
    }

    @Test
    void repeatedPaystackSuccessDoesNotQueueNotificationsAgain() {
        when(payment.getProvider()).thenReturn("PAYSTACK");
        when(payment.getStatus()).thenReturn("SUCCESS");

        paystackProcessor.markSuccessful(
                paymentId,
                "PAYSTACK-TEST-REFERENCE",
                "card"
        );

        verify(paymentNotifications, never())
                .queuePaymentConfirmedNotifications(any(), any());

        verify(bookingRepository, never()).save(any());
    }

    @Test
    void repeatedMpesaSuccessDoesNotQueueNotificationsAgain() {
        when(payment.getProvider()).thenReturn("MPESA");
        when(payment.getStatus()).thenReturn("SUCCESS");

        mpesaProcessor.processResult(
                paymentId,
                "0",
                "Success",
                new BigDecimal("16500.00"),
                "TEST-MPESA-RECEIPT"
        );

        verify(paymentNotifications, never())
                .queuePaymentConfirmedNotifications(any(), any());

        verify(bookingRepository, never()).save(any());
    }
}
