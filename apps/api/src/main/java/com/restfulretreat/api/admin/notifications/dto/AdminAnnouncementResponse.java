package com.restfulretreat.api.admin.notifications.dto;

public record AdminAnnouncementResponse(
        String eventKey,
        int recipients,
        int inAppNotificationsQueued,
        int emailsQueued
) {}
