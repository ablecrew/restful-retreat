package com.restfulretreat.api.payments.mpesa;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.payments.mpesa")
public record MpesaProperties(
        String baseUrl,
        String consumerKey,
        String consumerSecret,
        String shortcode,
        String passkey,
        String callbackUrl,
        String transactionType
) {
}