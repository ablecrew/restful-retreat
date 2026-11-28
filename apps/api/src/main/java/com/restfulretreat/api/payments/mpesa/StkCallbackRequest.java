
package com.restfulretreat.api.payments.mpesa;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

@JsonIgnoreProperties(ignoreUnknown = true)
public record StkCallbackRequest(
        @JsonProperty("Body")
        CallbackBody body
) {
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CallbackBody(
            @JsonProperty("stkCallback")
            StkCallback stkCallback
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record StkCallback(
            @JsonProperty("MerchantRequestID")
            String merchantRequestId,

            @JsonProperty("CheckoutRequestID")
            String checkoutRequestId,

            @JsonProperty("ResultCode")
            Integer resultCode,

            @JsonProperty("ResultDesc")
            String resultDescription,

            @JsonProperty("CallbackMetadata")
            CallbackMetadata callbackMetadata
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CallbackMetadata(
            @JsonProperty("Item")
            List<CallbackItem> items
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CallbackItem(
            @JsonProperty("Name")
            String name,

            @JsonProperty("Value")
            Object value
    ) {
    }
}
