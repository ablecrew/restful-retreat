package com.restfulretreat.api.notifications.controller;

import com.restfulretreat.api.notifications.dto.NotificationResponse;
import com.restfulretreat.api.notifications.service.GuestNotificationService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/notifications")
public class GuestNotificationController {

    private final GuestNotificationService guestNotificationService;

    public GuestNotificationController(GuestNotificationService guestNotificationService) {
        this.guestNotificationService = guestNotificationService;
    }

    @GetMapping
    public Page<NotificationResponse> getNotifications(
            Authentication authentication,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC)
            Pageable pageable
    ) {
        return guestNotificationService.getNotifications(
                authentication.getName(), pageable
        );
    }

    @PostMapping("/{id}/read")
    public NotificationResponse markAsRead(
            @PathVariable UUID id,
            Authentication authentication
    ) {
        return guestNotificationService.markAsRead(
                authentication.getName(), id
        );
    }
}
