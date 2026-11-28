package com.restfulretreat.api.payments.service;

import com.restfulretreat.api.bookings.entity.Booking;
import com.restfulretreat.api.bookings.repository.BookingRepository;
import com.restfulretreat.api.payments.dto.CreatePaymentRequest;
import com.restfulretreat.api.payments.entity.Payment;
import com.restfulretreat.api.payments.repository.PaymentRepository;
import com.restfulretreat.api.properties.repository.PropertyRepository;
import com.restfulretreat.api.users.entity.AppUser;
import com.restfulretreat.api.users.repository.AppUserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class PaymentPreparationService {

    private final PaymentRepository paymentRepository;
    private final BookingRepository bookingRepository;
    private final AppUserRepository appUserRepository;
    private final PropertyRepository propertyRepository;

    public PaymentPreparationService(
            PaymentRepository paymentRepository,
            BookingRepository bookingRepository,
            AppUserRepository appUserRepository,
            PropertyRepository propertyRepository
    ) {
        this.paymentRepository = paymentRepository;
        this.bookingRepository = bookingRepository;
        this.appUserRepository = appUserRepository;
        this.propertyRepository = propertyRepository;
    }

    @Transactional
    public PreparationResult preparePayment(
            UUID bookingId,
            String authenticatedEmail,
            CreatePaymentRequest request
    ) {
        AppUser guest = appUserRepository.findByEmail(authenticatedEmail)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED, "Authenticated user not found"
                ));

        Booking initialBooking = bookingRepository.findByIdAndGuestId(bookingId, guest.getId())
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

        if (!guest.getId().equals(booking.getGuestId())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found");
        }

        String provider = request.provider().trim().toUpperCase(Locale.ROOT);
        String method = request.paymentMethod().trim().toUpperCase(Locale.ROOT);
        String idempotencyKey = request.idempotencyKey().trim();

        boolean validCombination =
                ("PAYSTACK".equals(provider)
                        && List.of("CARD", "MOBILE_MONEY").contains(method))
                        || ("MPESA".equals(provider) && "MPESA".equals(method));

        if (!validCombination) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Unsupported payment provider and payment method combination"
            );
        }

        var existingPayment = paymentRepository.findByIdempotencyKey(idempotencyKey);
        if (existingPayment.isPresent()) {
            Payment existing = existingPayment.get();

            if (!existing.getBookingId().equals(bookingId)
                    || !existing.getProvider().equals(provider)
                    || !existing.getPaymentMethod().equals(method)) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT, "Idempotency key has already been used"
                );
            }

            return new PreparationResult(existing, false);
        }

        if (!"PENDING".equals(booking.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Payment can only be initiated for a pending booking"
            );
        }

        if (paymentRepository.existsByBookingIdAndStatusIn(
                bookingId, List.of("PENDING", "PROCESSING"))) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A payment attempt is already in progress for this booking"
            );
        }

        boolean hasSuccessfulPayment = paymentRepository
                .findAllByBookingIdOrderByCreatedAtDesc(bookingId)
                .stream()
                .anyMatch(payment -> "SUCCESS".equals(payment.getStatus()));

        if (hasSuccessfulPayment) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "This booking has already been paid"
            );
        }

        if ("MPESA".equals(provider)
                && (request.phoneNumber() == null || request.phoneNumber().isBlank())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A phone number is required for M-Pesa payments"
            );
        }

        Payment payment = new Payment();
        payment.setBookingId(booking.getId());
        payment.setProvider(provider);
        payment.setPaymentMethod(method);
        payment.setIdempotencyKey(idempotencyKey);
        payment.setAmount(booking.getTotalAmount());
        payment.setCurrency(booking.getCurrency());
        payment.setStatus("PROCESSING");
        payment.setInitiatedAt(OffsetDateTime.now());

        return new PreparationResult(paymentRepository.saveAndFlush(payment), true);
    }

    public record PreparationResult(Payment payment, boolean newlyCreated) {
    }
}
