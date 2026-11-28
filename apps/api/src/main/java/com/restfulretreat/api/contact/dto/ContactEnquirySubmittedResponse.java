package com.restfulretreat.api.contact.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record ContactEnquirySubmittedResponse(
        UUID id,
        String status,
        OffsetDateTime submittedAt,
        String message
) {}
