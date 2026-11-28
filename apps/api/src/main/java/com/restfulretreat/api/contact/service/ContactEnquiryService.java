package com.restfulretreat.api.contact.service;

import com.restfulretreat.api.contact.dto.ContactEnquiryResponse;
import com.restfulretreat.api.contact.dto.ContactEnquirySubmittedResponse;
import com.restfulretreat.api.contact.dto.CreateContactEnquiryRequest;
import com.restfulretreat.api.contact.dto.UpdateContactEnquiryStatusRequest;
import com.restfulretreat.api.contact.entity.ContactEnquiry;
import com.restfulretreat.api.contact.repository.ContactEnquiryRepository;
import com.restfulretreat.api.notifications.service.NotificationService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@Service
public class ContactEnquiryService {

    private final ContactEnquiryRepository repository;
    private final NotificationService notificationService;
    private final String adminEmail;

    public ContactEnquiryService(
            ContactEnquiryRepository repository,
            NotificationService notificationService,
            @Value("${notifications.admin.email:}") String adminEmail
    ) {
        this.repository = repository;
        this.notificationService = notificationService;
        this.adminEmail = adminEmail;
    }

    @Transactional
    public ContactEnquirySubmittedResponse submit(CreateContactEnquiryRequest request) {
        ContactEnquiry enquiry = repository.saveAndFlush(new ContactEnquiry(request));

        String body = "A new Contact Us enquiry has been submitted.\n\n"
                + "Enquiry ID: " + enquiry.getId() + "\n"
                + "Name: " + enquiry.getName() + "\n"
                + "Reply email: " + enquiry.getEmail() + "\n"
                + "Subject: " + enquiry.getSubject() + "\n\n"
                + "Message:\n" + enquiry.getMessage() + "\n\n"
                + "Please reply directly to the visitor's email address above.";

        notificationService.queueAdminEmail(
                "contact-enquiry-" + enquiry.getId(),
                "New Restful Retreat contact enquiry: " + enquiry.getSubject(),
                body
        );

        return new ContactEnquirySubmittedResponse(
                enquiry.getId(), enquiry.getStatus(), enquiry.getCreatedAt(),
                adminEmail == null || adminEmail.isBlank()
                        ? "Your enquiry was received. Email notifications are not configured yet."
                        : "Your enquiry was received successfully."
        );
    }

    @Transactional(readOnly = true)
    public Page<ContactEnquiryResponse> list(Pageable pageable) {
        return repository.findAll(pageable).map(ContactEnquiryResponse::from);
    }

    @Transactional(readOnly = true)
    public ContactEnquiryResponse get(UUID id) {
        return ContactEnquiryResponse.from(find(id));
    }

    @Transactional
    public ContactEnquiryResponse updateStatus(
            UUID id,
            UpdateContactEnquiryStatusRequest request
    ) {
        ContactEnquiry enquiry = find(id);
        enquiry.updateStatus(request.status());
        return ContactEnquiryResponse.from(repository.save(enquiry));
    }

    private ContactEnquiry find(UUID id) {
        return repository.findById(id).map(enquiry -> enquiry)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Contact enquiry was not found."
                ));
    }
}
