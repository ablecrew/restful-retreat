
package com.restfulretreat.api.notifications.service;

import com.restfulretreat.api.notifications.entity.NotificationDelivery;
import com.restfulretreat.api.notifications.repository.NotificationDeliveryRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class NotificationDeliveryWorker {

    private static final List<String> ELIGIBLE_STATUSES =
            List.of("PENDING", "FAILED");

    private static final int MAX_RETRY_DELAY_MINUTES = 60;

    private final NotificationDeliveryRepository deliveryRepository;

    public NotificationDeliveryWorker(
            NotificationDeliveryRepository deliveryRepository
    ) {
        this.deliveryRepository = deliveryRepository;
    }

    /**
     * Finds due deliveries and attempts to claim them.
     */
    @Transactional
    public List<UUID> claimDueDeliveries() {

        OffsetDateTime now = OffsetDateTime.now();

        List<NotificationDelivery> candidates =
                deliveryRepository
                        .findTop50ByStatusInAndNextAttemptAtLessThanEqualOrderByCreatedAtAsc(
                                ELIGIBLE_STATUSES,
                                now
                        );

        return candidates.stream()
                .map(NotificationDelivery::getId)
                .filter(id -> claim(id, now))
                .toList();
    }

    @Transactional
    public boolean claim(UUID deliveryId) {
        return claim(deliveryId, OffsetDateTime.now());
    }

    private boolean claim(UUID deliveryId, OffsetDateTime now) {
        return deliveryRepository.claimDelivery(deliveryId, now) == 1;
    }

    /**
     * Records a successful provider delivery.
     * Call only after the provider confirms acceptance.
     */
    @Transactional
    public void markSent(UUID deliveryId) {

        NotificationDelivery delivery = getProcessingDelivery(deliveryId);

        delivery.setStatus("SENT");
        delivery.setSentAt(OffsetDateTime.now());
        delivery.setLastError(null);
        delivery.setProcessingStartedAt(null);

        deliveryRepository.save(delivery);
    }

    @Transactional
    public int recoverAbandonedDeliveries() {

        OffsetDateTime now = OffsetDateTime.now();

        OffsetDateTime cutoff = now.minusMinutes(10);

        return deliveryRepository.recoverAbandonedDeliveries(
                cutoff,
                now
        );
    }

    /**
     * Records a temporary delivery failure and schedules a retry.
     */
    @Transactional
    public void markFailed(UUID deliveryId, String errorMessage) {

        NotificationDelivery delivery = getProcessingDelivery(deliveryId);

        delivery.setStatus("FAILED");
        delivery.setLastError(limitErrorMessage(errorMessage));
        delivery.setProcessingStartedAt(null);

        if (delivery.getAttempts() < delivery.getMaxAttempts()) {
            long delayMinutes = calculateRetryDelay(delivery.getAttempts());

            delivery.setNextAttemptAt(
                    OffsetDateTime.now().plusMinutes(delayMinutes)
            );
        }

        deliveryRepository.save(delivery);
    }

    private NotificationDelivery getProcessingDelivery(UUID deliveryId) {

        NotificationDelivery delivery = deliveryRepository.findById(deliveryId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Notification delivery not found: " + deliveryId
                        )
                );

        if (!"PROCESSING".equals(delivery.getStatus())) {
            throw new IllegalStateException(
                    "Notification delivery is not being processed."
            );
        }

        return delivery;
    }

    private long calculateRetryDelay(int attempts) {

        int exponent = Math.max(0, attempts - 1);

        long delay = 1L << Math.min(exponent, 6);

        return Math.min(delay, MAX_RETRY_DELAY_MINUTES);
    }

    private String limitErrorMessage(String errorMessage) {

        if (errorMessage == null || errorMessage.isBlank()) {
            return "Delivery failed without a reported error.";
        }

        int maximumLength = 2000;

        return errorMessage.length() > maximumLength
                ? errorMessage.substring(0, maximumLength)
                : errorMessage;
    }
}
