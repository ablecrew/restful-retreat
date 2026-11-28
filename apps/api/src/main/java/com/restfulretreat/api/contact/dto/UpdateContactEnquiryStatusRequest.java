package com.restfulretreat.api.contact.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record UpdateContactEnquiryStatusRequest(
        @NotNull
        @Pattern(regexp = "NEW|IN_PROGRESS|RESOLVED|CLOSED")
        String status
) {}
