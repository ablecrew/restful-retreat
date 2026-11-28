
package com.restfulretreat.api.admin.notifications.dto;

import com.restfulretreat.api.notifications.entity.NotificationDelivery;

import java.time.OffsetDateTime;
import java.util.UUID;

public record AdminNotificationDeliveryResponse(
        UUID id,
        String eventKey,
        String recipientType,
        UUID recipientUserId,
        String recipientEmail,
        String channel,
        String subject,
        String status,
        int attempts,
        int maxAttempts,
        String lastError,
        OffsetDateTime nextAttemptAt,
        OffsetDateTime createdAt,
        OffsetDateTime sentAt
) {
    public static AdminNotificationDeliveryResponse from(NotificationDelivery d) {
        String recipientEmail = "EMAIL".equalsIgnoreCase(d.getChannel())
                ? d.getDestination()
                : null;

        return new AdminNotificationDeliveryResponse(
                d.getId(),
                d.getEventKey(),
                d.getRecipientType(),
                d.getRecipientUserId(),
                recipientEmail,
                d.getChannel(),
                d.getSubject(),
                d.getStatus(),
                d.getAttempts(),
                d.getMaxAttempts(),
                d.getLastError(),
                d.getNextAttemptAt(),
                d.getCreatedAt(),
                d.getSentAt()
        );
    }
}
