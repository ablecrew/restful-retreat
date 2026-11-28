
package com.restfulretreat.api.notifications.service;

import com.restfulretreat.api.notifications.entity.NotificationDelivery;
import com.restfulretreat.api.notifications.repository.NotificationDeliveryRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Component
public class NotificationEmailDispatcher {

    private static final Logger log =
            LoggerFactory.getLogger(NotificationEmailDispatcher.class);

    private static final List<String> ELIGIBLE_STATUSES =
            List.of("PENDING", "FAILED");

    private final NotificationDeliveryRepository deliveryRepository;
    private final NotificationDeliveryWorker deliveryWorker;
    private final GmailEmailSender emailSender;
    private final AuthEmailPayloadEncryptionService encryptionService;

    public NotificationEmailDispatcher(
            NotificationDeliveryRepository deliveryRepository,
            NotificationDeliveryWorker deliveryWorker,
            GmailEmailSender emailSender,
            AuthEmailPayloadEncryptionService encryptionService
    ) {
        this.deliveryRepository = deliveryRepository;
        this.deliveryWorker = deliveryWorker;
        this.emailSender = emailSender;
        this.encryptionService = encryptionService;
    }

    @Scheduled(fixedDelayString = "${notifications.worker.email-delay-ms:15000}")
    public void dispatchEmails() {
        List<NotificationDelivery> candidates =
                deliveryRepository
                        .findTop50ByChannelAndStatusInAndNextAttemptAtLessThanEqualOrderByCreatedAtAsc(
                                "EMAIL",
                                ELIGIBLE_STATUSES,
                                OffsetDateTime.now()
                        );

        for (NotificationDelivery candidate : candidates) {
            UUID deliveryId = candidate.getId();

            // Atomic claim prevents another worker from sending the same delivery.
            if (!deliveryWorker.claim(deliveryId)) {
                continue;
            }

            try {
                NotificationDelivery delivery = deliveryRepository
                        .findById(deliveryId)
                        .orElseThrow(() -> new IllegalStateException(
                                "Claimed notification delivery disappeared: "
                                        + deliveryId
                        ));

                String encryptedPayload = delivery.getEncryptedAuthPayload();

                if (encryptedPayload != null && !encryptedPayload.isBlank()) {
                    String decryptedBody =
                            encryptionService.decrypt(encryptedPayload);

                    emailSender.send(delivery, decryptedBody);
                } else {
                    emailSender.send(delivery);
                }
                deliveryWorker.markSent(deliveryId);

                log.info("Email notification sent. Delivery ID: {}", deliveryId);

            } catch (Exception exception) {
                String error = exception.getMessage();

                try {
                    deliveryWorker.markFailed(deliveryId, error);
                } catch (Exception recordingException) {
                    log.error(
                            "Could not record email delivery failure. ID: {}",
                            deliveryId,
                            recordingException
                    );
                }

                log.error(
                        "Email notification failed. Delivery ID: {}",
                        deliveryId,
                        exception
                );
            }
        }
    }

    @Scheduled(fixedDelayString = "${notifications.worker.recovery-delay-ms:60000}")
    public void recoverAbandonedDeliveries() {
        int recovered = deliveryWorker.recoverAbandonedDeliveries();

        if (recovered > 0) {
            log.warn(
                    "Recovered {} abandoned notification deliveries.",
                    recovered
            );
        }
    }
}
