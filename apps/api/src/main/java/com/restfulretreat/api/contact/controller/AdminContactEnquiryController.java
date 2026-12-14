package com.restfulretreat.api.contact.controller;

import com.restfulretreat.api.contact.dto.ContactEnquiryResponse;
import com.restfulretreat.api.contact.dto.UpdateContactEnquiryStatusRequest;
import com.restfulretreat.api.contact.service.ContactEnquiryService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/contact-enquiries")
@PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
public class AdminContactEnquiryController {

    private final ContactEnquiryService service;

    public AdminContactEnquiryController(ContactEnquiryService service) {
        this.service = service;
    }

    @GetMapping
    public Page<ContactEnquiryResponse> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        if (page < 0 || size < 1 || size > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "page must be >= 0 and size must be between 1 and 100.");
        }
        return service.list(PageRequest.of(page, size,
                Sort.by(Sort.Direction.DESC, "createdAt")));
    }

    @GetMapping("/{id}")
    public ContactEnquiryResponse get(@PathVariable UUID id) {
        return service.get(id);
    }

    @PatchMapping("/{id}/status")
    public ContactEnquiryResponse updateStatus(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateContactEnquiryStatusRequest request
    ) {
        return service.updateStatus(id, request);
    }
}
