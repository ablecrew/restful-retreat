package com.restfulretreat.api.payments.paystack;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.payments.paystack")
public record PaystackProperties(
        String baseUrl,
        String secretKey,
        String callbackUrl
) {
}