
package com.restfulretreat.api.payments.service;

import com.restfulretreat.api.payments.entity.Payment;
import com.restfulretreat.api.payments.repository.PaymentRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.UUID;

@Service
public class PaymentInitiationResultService {

    private final PaymentRepository paymentRepository;

    public PaymentInitiationResultService(
            PaymentRepository paymentRepository
    ) {
        this.paymentRepository = paymentRepository;
    }

    @Transactional
    public Payment recordInitiationResult(
            UUID paymentId,
            String status,
            String providerReference,
            String failureReason,
            boolean completed
    ) {
        Payment payment = paymentRepository.findByIdForUpdate(paymentId)
                .orElseThrow(() -> new IllegalStateException(
                        "Payment not found: " + paymentId
                ));

        // A verified callback or reconciliation result takes precedence.
        if ("SUCCESS".equals(payment.getStatus())
                || "CANCELLED".equals(payment.getStatus())
                || "REFUNDED".equals(payment.getStatus())) {
            return payment;
        }

        payment.setStatus(status);

        if (providerReference != null && !providerReference.isBlank()) {
            payment.setProviderReference(providerReference);
        }

        payment.setFailureReason(failureReason);

        if (completed) {
            payment.setCompletedAt(OffsetDateTime.now());
        }

        return paymentRepository.save(payment);
    }
}
