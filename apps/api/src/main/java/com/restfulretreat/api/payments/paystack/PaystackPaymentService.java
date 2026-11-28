package com.restfulretreat.api.payments.paystack;

import com.restfulretreat.api.payments.dto.CreatePaymentRequest;
import com.restfulretreat.api.payments.entity.Payment;
import com.restfulretreat.api.payments.service.PaymentPreparationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.Locale;
import java.util.UUID;

@Service
public class PaystackPaymentService {

    private static final Logger log =
            LoggerFactory.getLogger(PaystackPaymentService.class);

    private final PaymentPreparationService preparation;
    private final PaystackClient client;
    private final PaystackPaymentPersistenceService persistence;
    private final PaystackPaymentResultProcessor resultProcessor;

    public PaystackPaymentService(
            PaymentPreparationService preparation,
            PaystackClient client,
            PaystackPaymentPersistenceService persistence,
            PaystackPaymentResultProcessor resultProcessor
    ) {
        this.preparation = preparation;
        this.client = client;
        this.persistence = persistence;
        this.resultProcessor = resultProcessor;
    }

    public Payment initiate(
            UUID bookingId,
            String email,
            CreatePaymentRequest request
    ) {
        var prepared = preparation.preparePayment(bookingId, email, request);
        Payment payment = prepared.payment();

        if (!"PAYSTACK".equalsIgnoreCase(payment.getProvider())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Paystack gateway was not selected"
            );
        }

        if (payment.getCheckoutUrl() != null && !payment.getCheckoutUrl().isBlank()) {
            return payment;
        }

        if (!prepared.newlyCreated()) {
            String existingReference = payment.getProviderReference();

            if (existingReference == null || existingReference.isBlank()) {
                existingReference = referenceFor(payment);
                payment = persistence.saveReference(payment.getId(), existingReference);
            }

            return reconcileExistingAttempt(payment);
        }

        String reference = referenceFor(payment);

        try {
            payment = persistence.saveReference(payment.getId(), reference);

            log.info("Initializing Paystack checkout for payment {}", payment.getId());

            var init = client.initializeTransaction(
                    email,
                    payment.getAmount(),
                    payment.getCurrency(),
                    reference,
                    payment.getPaymentMethod()
            );

            if (!reference.equals(init.reference())) {
                throw new IllegalStateException(
                        "Paystack returned a different transaction reference"
                );
            }

            return persistence.saveCheckout(
                    payment.getId(), reference, init.authorizationUrl()
            );

        } catch (ResponseStatusException ex) {
            throw ex;
        } catch (RuntimeException ex) {
            log.error(
                    "Paystack initialization failed for payment {} ({}): {}",
                    payment.getId(),
                    ex.getClass().getSimpleName(),
                    ex.getMessage()
            );

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Paystack checkout initialization has an uncertain outcome. "
                            + "Retry with the SAME idempotency key; do not create another payment yet.",
                    ex
            );
        }
    }

    private String referenceFor(Payment payment) {
        return "RR-" + payment.getId().toString()
                .replace("-", "")
                .toUpperCase(Locale.ROOT);
    }

    public void reconcile(Payment payment) {
        if (!"PAYSTACK".equalsIgnoreCase(payment.getProvider())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Payment provider is not Paystack"
            );
        }

        String reference = payment.getProviderReference();
        if (reference == null || reference.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This payment has no Paystack reference to verify"
            );
        }

        final PaystackClient.VerifiedTransaction verified;
        try {
            verified = client.verifyTransaction(reference);
        } catch (RuntimeException ex) {
            log.error(
                    "Paystack verification failed for payment {}. Exception type: {}",
                    payment.getId(),
                    ex.getClass().getSimpleName(),
                    ex
            );
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Could not verify the existing Paystack transaction. Retry later; no new checkout was created.",
                    ex
            );
        }

        validateVerifiedPayment(payment, verified);
        String status = verified.status() == null
                ? ""
                : verified.status().toLowerCase(Locale.ROOT);

        if ("success".equals(status)) {
            if (verified.transactionId() <= 0) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Paystack returned an invalid transaction ID"
                );
            }
            resultProcessor.markSuccessful(
                    payment.getId(),
                    Long.toString(verified.transactionId()),
                    verified.channel()
            );
            return;
        }

        if ("abandoned".equals(status) || "failed".equals(status)) {
            persistence.markAbandoned(payment.getId(), status);
            return;
        }

        throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Paystack transaction is not yet complete. Current verified status: "
                        + (status.isBlank() ? "unknown" : status)
                        + ". No new checkout was created; retry reconciliation later."
        );
    }

    private Payment reconcileExistingAttempt(Payment payment) {
        final PaystackClient.VerifiedTransaction verified;

        try {
            verified = client.verifyTransaction(payment.getProviderReference());
        } catch (RuntimeException ex) {
            log.error(
                    "Paystack verification failed for payment {}. Exception type: {}",
                    payment.getId(),
                    ex.getClass().getSimpleName(),
                    ex
            );

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Could not verify the existing Paystack attempt. "
                            + "No new transaction was created; retry verification later.",
                    ex
            );
        }

        validateVerifiedPayment(payment, verified);
        String status = verified.status() == null
                ? ""
                : verified.status().toLowerCase(Locale.ROOT);

        if ("success".equals(status)) {
            if (verified.transactionId() <= 0) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Paystack returned an invalid transaction ID"
                );
            }

            resultProcessor.markSuccessful(
                    payment.getId(),
                    Long.toString(verified.transactionId()),
                    verified.channel()
            );

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Paystack confirms this payment succeeded. Refresh the booking and payment status; do not start another checkout."
            );
        }

        if ("abandoned".equals(status) || "failed".equals(status)) {
            persistence.markAbandoned(payment.getId(), status);

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "The previous Paystack attempt was " + status
                            + ". It has been marked FAILED. Start a new payment using a NEW idempotency key."
            );
        }

        throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "The previous Paystack transaction is still "
                        + (status.isBlank() ? "unresolved" : status)
                        + ". No new checkout was created. Retry verification later."
        );
    }

    private void validateVerifiedPayment(
            Payment payment,
            PaystackClient.VerifiedTransaction verified
    ) {
        long expectedAmount = payment.getAmount().movePointRight(2).longValueExact();

        if (!payment.getProviderReference().equals(verified.reference())
                || expectedAmount != verified.amount()
                || !payment.getCurrency().equalsIgnoreCase(verified.currency())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Paystack verification does not match the stored payment amount, currency, or reference."
            );
        }
    }
}