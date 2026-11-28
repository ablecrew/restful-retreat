package com.restfulretreat.api.payments.service;

import com.restfulretreat.api.bookings.repository.BookingRepository;
import com.restfulretreat.api.payments.dto.CreatePaymentRequest;
import com.restfulretreat.api.payments.dto.PaymentResponse;
import com.restfulretreat.api.payments.entity.Payment;
import com.restfulretreat.api.payments.mpesa.DarajaClient;
import com.restfulretreat.api.payments.mpesa.StkCallbackRequest;
import com.restfulretreat.api.payments.paystack.PaystackPaymentService;
import com.restfulretreat.api.payments.repository.PaymentRepository;
import com.restfulretreat.api.properties.repository.PropertyRepository;
import com.restfulretreat.api.users.entity.AppUser;
import com.restfulretreat.api.users.repository.AppUserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class PaymentService {

    private final PaymentRepository paymentRepository;
    private final BookingRepository bookingRepository;
    private final AppUserRepository appUserRepository;
    private final DarajaClient darajaClient;
    private final PaymentPreparationService paymentPreparationService;
    private final PaymentInitiationResultService paymentInitiationResultService;
    private final MpesaCallbackInboxService mpesaCallbackInboxService;
    private final PaystackPaymentService paystackPaymentService;

    public PaymentService(
            PaymentRepository paymentRepository,
            BookingRepository bookingRepository,
            AppUserRepository appUserRepository,
            DarajaClient darajaClient,
            PaymentPreparationService paymentPreparationService,
            PaymentInitiationResultService paymentInitiationResultService,
            MpesaCallbackInboxService mpesaCallbackInboxService,
            PaystackPaymentService paystackPaymentService
    ) {
        this.paymentRepository = paymentRepository;
        this.bookingRepository = bookingRepository;
        this.appUserRepository = appUserRepository;
        this.darajaClient = darajaClient;
        this.paymentPreparationService = paymentPreparationService;
        this.paymentInitiationResultService = paymentInitiationResultService;
        this.mpesaCallbackInboxService = mpesaCallbackInboxService;
        this.paystackPaymentService = paystackPaymentService;
    }

    public PaymentResponse createPayment(
            UUID bookingId,
            String authenticatedEmail,
            CreatePaymentRequest request
    ) {
        if ("PAYSTACK".equalsIgnoreCase(request.provider())) {
            return toResponse(paystackPaymentService.initiate(
                    bookingId, authenticatedEmail, request
            ));
        }

        if (!"MPESA".equalsIgnoreCase(request.provider())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Unsupported payment provider"
            );
        }

        PaymentPreparationService.PreparationResult result =
                paymentPreparationService.preparePayment(
                        bookingId, authenticatedEmail, request
                );

        Payment payment = result.payment();

        if (!result.newlyCreated()) {
            return toResponse(payment);
        }

        try {
            var booking = bookingRepository.findById(payment.getBookingId())
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND, "Booking not found"
                    ));

            var stkResponse = darajaClient.initiateStkPush(
                    request.phoneNumber().trim(),
                    payment.getAmount(),
                    booking.getBookingReference(),
                    "Restful Retreat booking payment"
            );

            if (stkResponse == null) {
                payment.setStatus("PENDING");
                payment.setFailureReason(
                        "Daraja returned no response; reconciliation is required."
                );
            } else if (!"0".equals(stkResponse.responseCode())) {
                payment.setStatus("FAILED");
                payment.setFailureReason(
                        stkResponse.responseDescription() == null
                                ? "Daraja rejected the STK Push request"
                                : stkResponse.responseDescription()
                );
                payment.setCompletedAt(OffsetDateTime.now());
            } else if (stkResponse.checkoutRequestId() == null
                    || stkResponse.checkoutRequestId().isBlank()) {
                payment.setStatus("PENDING");
                payment.setFailureReason(
                        "STK Push outcome is uncertain; reconciliation is required."
                );
            } else {
                payment.setProviderReference(stkResponse.checkoutRequestId());
                payment.setStatus("PROCESSING");
                payment.setFailureReason(null);
            }
        } catch (RestClientException ex) {
            payment.setStatus("PENDING");
            payment.setFailureReason(
                    "STK Push outcome is uncertain; reconciliation is required."
            );
        }

        Payment updatedPayment = paymentInitiationResultService.recordInitiationResult(
                payment.getId(),
                payment.getStatus(),
                payment.getProviderReference(),
                payment.getFailureReason(),
                "FAILED".equals(payment.getStatus())
        );

        if (updatedPayment.getProviderReference() != null) {
            mpesaCallbackInboxService.processCheckout(updatedPayment.getProviderReference());
            updatedPayment = paymentRepository.findById(updatedPayment.getId())
                    .orElse(updatedPayment);
        }

        return toResponse(updatedPayment);
    }

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public PaymentResponse reconcilePayment(
            UUID paymentId,
            String authenticatedEmail
    ) {
        AppUser guest = appUserRepository.findByEmail(authenticatedEmail)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED, "Authenticated user not found"
                ));

        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Payment not found"
                ));

        bookingRepository.findByIdAndGuestId(payment.getBookingId(), guest.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Payment not found"
                ));

        if (!"PAYSTACK".equalsIgnoreCase(payment.getProvider())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only Paystack payments can be reconciled through this endpoint"
            );
        }

        if ("SUCCESS".equalsIgnoreCase(payment.getStatus())
                || "CANCELLED".equalsIgnoreCase(payment.getStatus())
                || "REFUNDED".equalsIgnoreCase(payment.getStatus())) {
            return toResponse(payment);
        }

        paystackPaymentService.reconcile(payment);

        Payment updated = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Payment not found"
                ));
        return toResponse(updated);
    }

    @Transactional
    public PaymentResponse getPayment(UUID paymentId, String authenticatedEmail) {
        AppUser guest = appUserRepository.findByEmail(authenticatedEmail)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED, "Authenticated user not found"
                ));

        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Payment not found"
                ));

        bookingRepository.findByIdAndGuestId(payment.getBookingId(), guest.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Payment not found"
                ));

        return toResponse(payment);
    }

    @Transactional
    public List<PaymentResponse> getBookingPayments(
            UUID bookingId,
            String authenticatedEmail
    ) {
        AppUser guest = appUserRepository.findByEmail(authenticatedEmail)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED, "Authenticated user not found"
                ));

        bookingRepository.findByIdAndGuestId(bookingId, guest.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Booking not found"
                ));

        return paymentRepository.findAllByBookingIdOrderByCreatedAtDesc(bookingId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    private PaymentResponse toResponse(Payment payment) {
        return new PaymentResponse(
                payment.getId(),
                payment.getBookingId(),
                payment.getProvider(),
                payment.getProviderReference(),
                payment.getStatus(),
                payment.getAmount(),
                payment.getCurrency(),
                payment.getPaymentMethod(),
                payment.getTransactionReference(),
                payment.getFailureReason(),
                payment.getInitiatedAt(),
                payment.getCompletedAt(),
                payment.getCreatedAt(),
                payment.getUpdatedAt(),
                payment.getCheckoutUrl()
        );
    }

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public void processMpesaCallback(StkCallbackRequest request) {
        try {
            mpesaCallbackInboxService.receive(request);
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, ex.getMessage(), ex
            );
        }
    }
}