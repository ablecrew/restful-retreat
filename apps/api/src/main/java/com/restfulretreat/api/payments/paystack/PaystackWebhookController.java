package com.restfulretreat.api.payments.paystack;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/payments/paystack")
public class PaystackWebhookController {
    private final PaystackWebhookService service;
    public PaystackWebhookController(PaystackWebhookService service) { this.service=service; }
    @PostMapping("/webhook")
    public ResponseEntity<Void> webhook(@RequestBody byte[] rawBody,
                                        @RequestHeader(value="x-paystack-signature", required=false) String signature) {
        service.handle(rawBody,signature);
        return ResponseEntity.ok().build();
    }
}
