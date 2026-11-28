package com.restfulretreat.api.admin.notifications.service;

import com.restfulretreat.api.admin.notifications.dto.AdminAnnouncementRequest;
import com.restfulretreat.api.admin.notifications.dto.AdminAnnouncementResponse;
import com.restfulretreat.api.notifications.repository.NotificationDeliveryRepository;
import com.restfulretreat.api.notifications.service.NotificationService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class AdminNotificationService {

    private final JdbcTemplate jdbcTemplate;
    private final NotificationService notificationService;
    private final NotificationDeliveryRepository deliveryRepository;

    public AdminNotificationService(
            JdbcTemplate jdbcTemplate,
            NotificationService notificationService,
            NotificationDeliveryRepository deliveryRepository
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.notificationService = notificationService;
        this.deliveryRepository = deliveryRepository;
    }

    @Transactional(readOnly = true)
    public Page<com.restfulretreat.api.admin.notifications.dto.AdminNotificationDeliveryResponse>
    getDeliveries(Pageable pageable) {
        return deliveryRepository.findAll(pageable)
                .map(com.restfulretreat.api.admin.notifications.dto.AdminNotificationDeliveryResponse::from);
    }

    @Transactional
    public AdminAnnouncementResponse createAnnouncement(AdminAnnouncementRequest request) {
        String eventKey = "admin-announcement-" + UUID.randomUUID();
        String roleFilter = request.audience().name();

        String recipientSql = """
                SELECT DISTINCT u.id, u.email,
                       CASE
                         WHEN EXISTS (SELECT 1 FROM user_roles x JOIN roles xr ON xr.id = x.role_id
                                      WHERE x.user_id = u.id AND xr.name = 'OWNER') THEN 'OWNER'
                         WHEN EXISTS (SELECT 1 FROM user_roles x JOIN roles xr ON xr.id = x.role_id
                                      WHERE x.user_id = u.id AND xr.name = 'ADMIN') THEN 'ADMIN'
                         ELSE 'GUEST'
                       END AS recipient_type
                FROM app_users u
                WHERE u.is_active = TRUE
                  AND (? = 'ALL' OR EXISTS (
                      SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                      WHERE ur.user_id = u.id AND r.name = ?
                  ))
                ORDER BY u.id
                """;

        List<Recipient> recipients = jdbcTemplate.query(
                recipientSql,
                (rs, rowNum) -> new Recipient(
                        rs.getObject("id", UUID.class),
                        rs.getString("email"),
                        rs.getString("recipient_type")
                ),
                roleFilter,
                roleFilter
        );

        int inAppQueued = 0;
        int emailsQueued = 0;
        boolean createInApp = request.channel() == AdminAnnouncementRequest.Channel.IN_APP
                || request.channel() == AdminAnnouncementRequest.Channel.BOTH;
        boolean createEmail = request.channel() == AdminAnnouncementRequest.Channel.EMAIL
                || request.channel() == AdminAnnouncementRequest.Channel.BOTH;

        for (Recipient recipient : recipients) {
            if (createInApp) {
                jdbcTemplate.update("""
                        INSERT INTO notifications
                            (user_id, notification_type, channel, title, message, payload, status)
                        VALUES (?, 'ADMIN_ANNOUNCEMENT', 'IN_APP', ?, ?, jsonb_build_object('eventKey', ?), 'PENDING')
                        """,
                        recipient.id(), request.title(), request.message(), eventKey
                );
                inAppQueued++;
            }

            if (createEmail && recipient.email() != null && !recipient.email().isBlank()) {
                notificationService.queueDelivery(
                        eventKey,
                        recipient.recipientType(),
                        recipient.id(),
                        "EMAIL",
                        recipient.email(),
                        request.title(),
                        request.message()
                );
                emailsQueued++;
            }
        }

        return new AdminAnnouncementResponse(
                eventKey, recipients.size(), inAppQueued, emailsQueued
        );
    }

    private record Recipient(UUID id, String email, String recipientType) {}
}
