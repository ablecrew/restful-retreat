package com.restfulretreat.api.notifications.dto;

import com.restfulretreat.api.notifications.entity.Notification;

import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;

public record NotificationResponse(
        UUID id,
        UUID bookingId,
        String notificationType,
        String channel,
        String title,
        String message,
        Map<String, Object> payload,
        String status,
        boolean read,
        OffsetDateTime readAt,
        OffsetDateTime sentAt,
        OffsetDateTime createdAt
) {
    public static NotificationResponse from(Notification notification) {
        return new NotificationResponse(
                notification.getId(),
                notification.getBookingId(),
                notification.getNotificationType(),
                notification.getChannel(),
                notification.getTitle(),
                notification.getMessage(),
                notification.getPayload(),
                notification.getStatus(),
                notification.getReadAt() != null,
                notification.getReadAt(),
                notification.getSentAt(),
                notification.getCreatedAt()
        );
    }
}
