package com.restfulretreat.api.admin.notifications.controller;

import com.restfulretreat.api.admin.notifications.dto.AdminAnnouncementRequest;
import com.restfulretreat.api.admin.notifications.dto.AdminAnnouncementResponse;
import com.restfulretreat.api.admin.notifications.dto.AdminNotificationDeliveryResponse;
import com.restfulretreat.api.admin.notifications.service.AdminNotificationService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/admin/notifications")
@PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
public class AdminNotificationController {

    private final AdminNotificationService notificationService;

    public AdminNotificationController(AdminNotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    public Page<AdminNotificationDeliveryResponse> getNotifications(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        if (page < 0 || size < 1 || size > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Page must be non-negative and size must be between 1 and 100.");
        }
        return notificationService.getDeliveries(
                PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"))
        );
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AdminAnnouncementResponse createAnnouncement(
            @Valid @RequestBody AdminAnnouncementRequest request
    ) {
        return notificationService.createAnnouncement(request);
    }
}
