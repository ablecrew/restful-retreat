package com.restfulretreat.api.payments.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.restfulretreat.api.payments.entity.MpesaCallbackInbox;
import com.restfulretreat.api.payments.entity.Payment;
import com.restfulretreat.api.payments.mpesa.DarajaClient;
import com.restfulretreat.api.payments.mpesa.StkCallbackRequest;
import com.restfulretreat.api.payments.repository.MpesaCallbackInboxRepository;
import com.restfulretreat.api.payments.repository.PaymentRepository;
import org.springframework.stereotype.Service;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClientException;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

@Service
public class MpesaCallbackInboxService {
    private final MpesaCallbackInboxRepository inboxRepository;
    private final PaymentRepository paymentRepository;
    private final DarajaClient darajaClient;
    private final PaymentResultProcessor resultProcessor;
    private final ObjectMapper objectMapper;

    public MpesaCallbackInboxService(MpesaCallbackInboxRepository inboxRepository,
                                     PaymentRepository paymentRepository,
                                     DarajaClient darajaClient,
                                     PaymentResultProcessor resultProcessor,
                                     ObjectMapper objectMapper) {
        this.inboxRepository = inboxRepository;
        this.paymentRepository = paymentRepository;
        this.darajaClient = darajaClient;
        this.resultProcessor = resultProcessor;
        this.objectMapper = objectMapper;
    }

    public void receive(StkCallbackRequest request) {
        validate(request);
        var callback = request.body().stkCallback();
        JsonNode payload = objectMapper.valueToTree(request);
        MpesaCallbackInbox inbox = inboxRepository.findByCheckoutRequestId(callback.checkoutRequestId())
                .orElseGet(() -> new MpesaCallbackInbox(callback.checkoutRequestId(), callback.merchantRequestId(), payload));
        if (!"PROCESSED".equals(inbox.getProcessingStatus())) {
            inbox.setPayload(payload);
            inbox.setMerchantRequestId(callback.merchantRequestId());
            inbox.setProcessingStatus("RECEIVED");
            inbox.setLastError(null);
            inboxRepository.saveAndFlush(inbox);
        }
        processCheckout(callback.checkoutRequestId());
    }

    /** Called after the STK Push response has been persisted. */
    public void processCheckout(String checkoutRequestId) {
        MpesaCallbackInbox inbox = inboxRepository.findByCheckoutRequestId(checkoutRequestId).orElse(null);
        if (inbox == null || "PROCESSED".equals(inbox.getProcessingStatus())
                || "REJECTED".equals(inbox.getProcessingStatus())) return;

        inbox.setAttempts(inbox.getAttempts() + 1);
        inbox.setProcessingStatus("PROCESSING");
        inboxRepository.save(inbox);

        try {
            Payment payment = paymentRepository.findByProviderReference(checkoutRequestId).orElse(null);
            if (payment == null) {
                retry(inbox, "Payment checkout reference has not been persisted yet.");
                return;
            }
            if (!"MPESA".equals(payment.getProvider())) {
                inbox.setProcessingStatus("REJECTED");
                inbox.setLastError("Payment provider mismatch.");
                inboxRepository.save(inbox);
                return;
            }

            StkCallbackRequest callbackRequest = objectMapper.treeToValue(inbox.getPayload(), StkCallbackRequest.class);
            var callback = callbackRequest.body().stkCallback();
            DarajaClient.StkQueryResponse query = darajaClient.queryStkPush(checkoutRequestId);
            if (query == null || !checkoutRequestId.equals(query.checkoutRequestId())
                    || !"0".equals(query.responseCode()) || query.resultCode() == null
                    || query.resultCode().isBlank()) {
                retry(inbox, "Daraja STK Query did not return a conclusive result.");
                return;
            }

            BigDecimal amount = null;
            String receipt = null;
            if ("0".equals(query.resultCode())) {
                amount = metadataValue(callback, "Amount");
                receipt = metadataText(callback, "MpesaReceiptNumber");
                if (amount == null || receipt == null || receipt.isBlank()) {
                    retry(inbox, "Successful callback is missing Amount or MpesaReceiptNumber metadata.");
                    return;
                }
            }

            resultProcessor.processResult(payment.getId(), query.resultCode(), query.resultDescription(), amount, receipt);
            inbox.setProcessingStatus("PROCESSED");
            inbox.setProcessedAt(OffsetDateTime.now());
            inbox.setLastError(null);
            inboxRepository.save(inbox);
        } catch (RestClientException ex) {
            retry(inbox, "Daraja is temporarily unavailable; callback retained for retry.");
        } catch (Exception ex) {
            retry(inbox, ex.getMessage() == null ? "Callback processing failed." : ex.getMessage());
        }
    }

    @Scheduled(fixedDelayString = "${app.payments.mpesa.callback-retry-delay-ms:60000}")
    public int retryPendingCallbacks() {
        List<MpesaCallbackInbox> pending = inboxRepository
                .findTop100ByProcessingStatusInOrderByReceivedAtAsc(List.of("RECEIVED", "RETRY", "PROCESSING"));
        int processed = 0;
        for (MpesaCallbackInbox item : pending) {
            String before = item.getProcessingStatus();
            processCheckout(item.getCheckoutRequestId());
            MpesaCallbackInbox after = inboxRepository.findByCheckoutRequestId(item.getCheckoutRequestId()).orElse(item);
            if (!"PROCESSED".equals(before) && "PROCESSED".equals(after.getProcessingStatus())) processed++;
        }
        return processed;
    }

    private void retry(MpesaCallbackInbox inbox, String reason) {
        inbox.setProcessingStatus("RETRY");
        inbox.setLastError(reason);
        inboxRepository.save(inbox);
    }

    private void validate(StkCallbackRequest request) {
        if (request == null || request.body() == null || request.body().stkCallback() == null
                || request.body().stkCallback().checkoutRequestId() == null
                || request.body().stkCallback().checkoutRequestId().isBlank()
                || request.body().stkCallback().resultCode() == null) {
            throw new IllegalArgumentException("Invalid M-Pesa callback payload or required fields are missing.");
        }
    }

    private BigDecimal metadataValue(StkCallbackRequest.StkCallback callback, String name) {
        if (callback.callbackMetadata() == null || callback.callbackMetadata().items() == null) return null;
        return callback.callbackMetadata().items().stream()
                .filter(item -> name.equals(item.name()) && item.value() != null)
                .map(item -> new BigDecimal(item.value().toString()))
                .findFirst().orElse(null);
    }

    private String metadataText(StkCallbackRequest.StkCallback callback, String name) {
        if (callback.callbackMetadata() == null || callback.callbackMetadata().items() == null) return null;
        return callback.callbackMetadata().items().stream()
                .filter(item -> name.equals(item.name()) && item.value() != null)
                .map(item -> item.value().toString())
                .findFirst().orElse(null);
    }
}
