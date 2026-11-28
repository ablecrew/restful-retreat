package com.restfulretreat.api.payments.paystack;

import com.restfulretreat.api.payments.entity.Payment;
import com.restfulretreat.api.payments.repository.PaymentRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;

@Service
public class PaystackWebhookService {

    private final PaystackProperties properties;
    private final ObjectMapper mapper;
    private final PaystackClient client;
    private final PaymentRepository payments;
    private final PaystackPaymentResultProcessor processor;

    public PaystackWebhookService(
            PaystackProperties properties,
            ObjectMapper mapper,
            PaystackClient client,
            PaymentRepository payments,
            PaystackPaymentResultProcessor processor
    ) {
        this.properties = properties;
        this.mapper = mapper;
        this.client = client;
        this.payments = payments;
        this.processor = processor;
    }

    public void handle(byte[] rawBody, String signature) {
        if (properties.secretKey() == null || properties.secretKey().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE, "Paystack is not configured"
            );
        }

        if (!validSignature(rawBody, signature)) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Invalid Paystack signature"
            );
        }

        try {
            JsonNode event = mapper.readTree(rawBody);

            if (!"charge.success".equals(event.path("event").asText())) {
                return;
            }

            String reference = event.path("data").path("reference").asText(null);
            if (reference == null || reference.isBlank()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST, "Missing transaction reference"
                );
            }

            Payment payment = payments.findByProviderReference(reference)
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND, "Payment reference not found"
                    ));

            if (!"PAYSTACK".equals(payment.getProvider())) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT, "Payment provider mismatch"
                );
            }

            var verified = client.verifyTransaction(reference);
            long expectedAmount = payment.getAmount()
                    .movePointRight(2)
                    .longValueExact();

            if (!"success".equalsIgnoreCase(verified.status())
                    || !reference.equals(verified.reference())
                    || !payment.getCurrency().equalsIgnoreCase(verified.currency())
                    || expectedAmount != verified.amount()
                    || verified.transactionId() <= 0) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Paystack verification did not match the expected payment"
                );
            }

            processor.markSuccessful(
                    payment.getId(),
                    Long.toString(verified.transactionId()),
                    verified.channel()
            );

        } catch (ResponseStatusException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Unable to process Paystack webhook",
                    ex
            );
        }
    }

    private boolean validSignature(byte[] body, String supplied) {
        if (supplied == null || supplied.isBlank()) {
            return false;
        }

        try {
            Mac mac = Mac.getInstance("HmacSHA512");
            mac.init(new SecretKeySpec(
                    properties.secretKey().getBytes(StandardCharsets.UTF_8),
                    "HmacSHA512"
            ));

            byte[] digest = mac.doFinal(body);
            byte[] expected = HexFormat.of()
                    .formatHex(digest)
                    .getBytes(StandardCharsets.US_ASCII);

            return MessageDigest.isEqual(
                    expected,
                    supplied.trim().getBytes(StandardCharsets.US_ASCII)
            );

        } catch (Exception ex) {
            throw new IllegalStateException(
                    "Unable to validate Paystack signature", ex
            );
        }
    }
}
