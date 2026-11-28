package com.restfulretreat.api.payments.paystack;

import com.restfulretreat.api.payments.entity.Payment;
import com.restfulretreat.api.payments.repository.PaymentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.UUID;

@Service
public class PaystackPaymentPersistenceService {

    private final PaymentRepository payments;

    public PaystackPaymentPersistenceService(PaymentRepository payments) {
        this.payments = payments;
    }

    @Transactional
    public Payment saveReference(UUID paymentId, String reference) {
        Payment payment = payments.findByIdForUpdate(paymentId).orElseThrow();
        requirePaystackPayment(payment);

        if (payment.getProviderReference() != null
                && !payment.getProviderReference().equals(reference)) {
            throw new IllegalStateException(
                    "Payment already has a different provider reference"
            );
        }
        if ("FAILED".equals(payment.getStatus())) {
            throw new IllegalStateException(
                    "A failed payment attempt cannot be reinitialized"
            );
        }

        payment.setProviderReference(reference);
        payment.setStatus("PROCESSING");
        return payments.save(payment);
    }

    @Transactional
    public Payment saveCheckout(UUID paymentId, String reference, String checkoutUrl) {
        Payment payment = payments.findByIdForUpdate(paymentId).orElseThrow();
        requirePaystackPayment(payment);

        if (!reference.equals(payment.getProviderReference())) {
            throw new IllegalStateException(
                    "Paystack reference does not match the payment attempt"
            );
        }
        if ("SUCCESS".equals(payment.getStatus())) {
            return payment;
        }
        if ("FAILED".equals(payment.getStatus())) {
            throw new IllegalStateException(
                    "Cannot attach checkout to a failed payment attempt"
            );
        }

        if (payment.getCheckoutUrl() == null || payment.getCheckoutUrl().isBlank()) {
            payment.setCheckoutUrl(checkoutUrl);
        }
        payment.setStatus("PROCESSING");
        payment.setFailureReason(null);
        return payments.save(payment);
    }

    @Transactional
    public Payment markAbandoned(UUID paymentId, String verifiedStatus) {
        Payment payment = payments.findByIdForUpdate(paymentId).orElseThrow();
        requirePaystackPayment(payment);

        if ("SUCCESS".equals(payment.getStatus())
                || "CANCELLED".equals(payment.getStatus())
                || "REFUNDED".equals(payment.getStatus())) {
            return payment;
        }

        payment.setStatus("FAILED");
        payment.setFailureReason(
                "Paystack verified transaction status: " + verifiedStatus
                        + ". No successful payment was recorded."
        );
        payment.setCompletedAt(OffsetDateTime.now());
        return payments.save(payment);
    }

    private void requirePaystackPayment(Payment payment) {
        if (!"PAYSTACK".equalsIgnoreCase(payment.getProvider())) {
            throw new IllegalStateException("Payment provider mismatch");
        }
    }
}
