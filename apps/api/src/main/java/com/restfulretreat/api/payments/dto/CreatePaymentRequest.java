package com.restfulretreat.api.payments.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreatePaymentRequest(

        @NotBlank
        @Pattern(regexp = "(?i)PAYSTACK|MPESA")
        String provider,

        @NotBlank
        @Pattern(regexp = "(?i)CARD|MOBILE_MONEY|MPESA")
        String paymentMethod,

        @NotBlank
        @Size(max = 255)
        String idempotencyKey,

        @Size(max = 20)
        String phoneNumber
) {
}
