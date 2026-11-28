package com.restfulretreat.api.contact.controller;

import com.restfulretreat.api.contact.dto.ContactEnquirySubmittedResponse;
import com.restfulretreat.api.contact.dto.CreateContactEnquiryRequest;
import com.restfulretreat.api.contact.service.ContactEnquiryService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/contact")
public class ContactController {

    private final ContactEnquiryService service;

    public ContactController(ContactEnquiryService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ContactEnquirySubmittedResponse submit(
            @Valid @RequestBody CreateContactEnquiryRequest request
    ) {
        return service.submit(request);
    }
}
