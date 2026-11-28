package com.restfulretreat.api.admin.notifications.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record AdminAnnouncementRequest(
        @NotNull Audience audience,
        @NotNull Channel channel,
        @NotBlank @Size(max = 200) String title,
        @NotBlank @Size(max = 10000) String message
) {
    public enum Audience { GUEST, OWNER, ALL }
    public enum Channel { IN_APP, EMAIL, BOTH }
}
