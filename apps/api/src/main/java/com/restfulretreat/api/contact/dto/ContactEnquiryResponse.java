package com.restfulretreat.api.contact.dto;

import com.restfulretreat.api.contact.entity.ContactEnquiry;

import java.time.OffsetDateTime;
import java.util.UUID;

public record ContactEnquiryResponse(
        UUID id,
        String name,
        String email,
        String subject,
        String message,
        String status,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {
    public static ContactEnquiryResponse from(ContactEnquiry enquiry) {
        return new ContactEnquiryResponse(
                enquiry.getId(), enquiry.getName(), enquiry.getEmail(),
                enquiry.getSubject(), enquiry.getMessage(), enquiry.getStatus(),
                enquiry.getCreatedAt(), enquiry.getUpdatedAt()
        );
    }
}
