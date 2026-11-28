
package com.restfulretreat.api.payments.mpesa;

import com.restfulretreat.api.payments.service.PaymentService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/payments/mpesa")
public class MpesaCallbackController {

    private final PaymentService paymentService;

    public MpesaCallbackController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @PostMapping("/callback")
    public ResponseEntity<CallbackAcknowledgement> callback(
            @RequestBody StkCallbackRequest request
    ) {
        paymentService.processMpesaCallback(request);

        return ResponseEntity.ok(
                new CallbackAcknowledgement(0, "Accepted")
        );
    }

    public record CallbackAcknowledgement(
            int ResultCode,
            String ResultDesc
    ) {
    }
}
