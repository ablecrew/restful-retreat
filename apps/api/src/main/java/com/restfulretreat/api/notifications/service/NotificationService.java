package com.restfulretreat.api.notifications.service;

import com.restfulretreat.api.notifications.entity.NotificationDelivery;
import com.restfulretreat.api.notifications.repository.NotificationDeliveryRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@Service
public class NotificationService {

    private static final String STATUS_PENDING = "PENDING";

    private final NotificationDeliveryRepository deliveryRepository;
    private final String adminEmail;
    private final String adminPhone;

    public NotificationService(
            NotificationDeliveryRepository deliveryRepository,
            @Value("${notifications.admin.email:}") String adminEmail,
            @Value("${notifications.admin.phone:}") String adminPhone
    ) {
        this.deliveryRepository = deliveryRepository;
        this.adminEmail = adminEmail;
        this.adminPhone = adminPhone;
    }

    @Transactional
    public void queueDelivery(
            String eventKey,
            String recipientType,
            UUID recipientUserId,
            String channel,
            String destination,
            String subject,
            String message
    ) {
        validate(eventKey, recipientType, channel, destination, message);

        boolean alreadyQueued = deliveryRepository
                .existsByEventKeyAndRecipientTypeAndChannelAndDestination(
                        eventKey, recipientType, channel, destination
                );
        if (alreadyQueued) return;

        NotificationDelivery delivery = new NotificationDelivery();
        delivery.setEventKey(eventKey);
        delivery.setRecipientType(recipientType);
        delivery.setRecipientUserId(recipientUserId);
        delivery.setChannel(channel);
        delivery.setDestination(destination);
        delivery.setSubject(subject);
        delivery.setMessage(message);
        delivery.setStatus(STATUS_PENDING);
        delivery.setAttempts(0);
        delivery.setMaxAttempts(5);
        delivery.setNextAttemptAt(OffsetDateTime.now());
        deliveryRepository.save(delivery);
    }

    @Transactional
    public void queueAuthenticationEmail(
            String eventKey,
            String recipientType,
            UUID recipientUserId,
            String destination,
            String subject,
            String encryptedPayload
    ) {
        if (encryptedPayload == null || encryptedPayload.isBlank()) {
            throw new IllegalArgumentException("Encrypted authentication payload is required.");
        }
        validate(eventKey, recipientType, "EMAIL", destination, "Encrypted authentication email.");

        boolean alreadyQueued = deliveryRepository
                .existsByEventKeyAndRecipientTypeAndChannelAndDestination(
                        eventKey, recipientType, "EMAIL", destination
                );
        if (alreadyQueued) return;

        NotificationDelivery delivery = new NotificationDelivery();
        delivery.setEventKey(eventKey);
        delivery.setRecipientType(recipientType);
        delivery.setRecipientUserId(recipientUserId);
        delivery.setChannel("EMAIL");
        delivery.setDestination(destination);
        delivery.setSubject(subject);
        delivery.setMessage("Encrypted authentication email.");
        delivery.setEncryptedAuthPayload(encryptedPayload);
        delivery.setStatus(STATUS_PENDING);
        delivery.setAttempts(0);
        delivery.setMaxAttempts(5);
        delivery.setNextAttemptAt(OffsetDateTime.now());
        deliveryRepository.save(delivery);
    }

    /** Queue one independently tracked email delivery for each configured admin inbox. */
    @Transactional
    public void queueAdminEmail(String eventKey, String subject, String message) {
        for (String recipient : adminEmailRecipients()) {
            queueDelivery(eventKey, "ADMIN", null, "EMAIL", recipient, subject, message);
        }
    }

    @Transactional
    public void queueAdminSms(String eventKey, String message) {
        if (adminPhone == null || adminPhone.isBlank()) return;
        queueDelivery(eventKey, "ADMIN", null, "SMS", adminPhone.trim(), null, message);
    }

    private String[] adminEmailRecipients() {
        if (adminEmail == null || adminEmail.isBlank()) return new String[0];
        Map<String, String> unique = new LinkedHashMap<>();
        Arrays.stream(adminEmail.split("[,;]"))
                .map(String::trim)
                .filter(value -> !value.isBlank())
                .forEach(value -> unique.putIfAbsent(value.toLowerCase(), value));
        return unique.values().toArray(String[]::new);
    }

    private void validate(
            String eventKey,
            String recipientType,
            String channel,
            String destination,
            String message
    ) {
        if (eventKey == null || eventKey.isBlank()) throw new IllegalArgumentException("Event key is required.");
        if (!"GUEST".equals(recipientType) && !"OWNER".equals(recipientType) && !"ADMIN".equals(recipientType)) {
            throw new IllegalArgumentException("Recipient type must be GUEST, OWNER, or ADMIN.");
        }
        if (!"EMAIL".equals(channel) && !"SMS".equals(channel)) {
            throw new IllegalArgumentException("Channel must be EMAIL or SMS.");
        }
        if (destination == null || destination.isBlank()) throw new IllegalArgumentException("Destination is required.");
        if (message == null || message.isBlank()) throw new IllegalArgumentException("Message is required.");
    }
}
