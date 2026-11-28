package com.restfulretreat.api.notifications.service;

import com.restfulretreat.api.notifications.dto.NotificationResponse;
import com.restfulretreat.api.notifications.entity.Notification;
import com.restfulretreat.api.notifications.repository.NotificationRepository;
import com.restfulretreat.api.users.entity.AppUser;
import com.restfulretreat.api.users.repository.AppUserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.UUID;

@Service
public class GuestNotificationService {

    private static final String IN_APP_CHANNEL = "IN_APP";

    private final AppUserRepository appUserRepository;
    private final NotificationRepository notificationRepository;

    public GuestNotificationService(
            AppUserRepository appUserRepository,
            NotificationRepository notificationRepository
    ) {
        this.appUserRepository = appUserRepository;
        this.notificationRepository = notificationRepository;
    }

    @Transactional(readOnly = true)
    public Page<NotificationResponse> getNotifications(String email, Pageable pageable) {
        AppUser user = getUser(email);
        return notificationRepository
                .findByUserIdAndChannelOrderByCreatedAtDesc(
                        user.getId(), IN_APP_CHANNEL, pageable
                )
                .map(NotificationResponse::from);
    }

    @Transactional
    public NotificationResponse markAsRead(String email, UUID notificationId) {
        AppUser user = getUser(email);
        Notification notification = notificationRepository
                .findByIdAndUserIdAndChannel(
                        notificationId, user.getId(), IN_APP_CHANNEL
                )
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Notification not found"
                ));

        // Marking an already-read notification is intentionally idempotent.
        if (notification.getReadAt() == null) {
            notification.setReadAt(OffsetDateTime.now());
            notification.setStatus("READ");
            notificationRepository.save(notification);
        }

        return NotificationResponse.from(notification);
    }

    private AppUser getUser(String email) {
        return appUserRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));
    }
}
