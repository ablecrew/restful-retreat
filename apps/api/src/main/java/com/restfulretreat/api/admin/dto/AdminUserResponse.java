package com.restfulretreat.api.admin.dto;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record AdminUserResponse(
        UUID id,
        String email,
        String firstName,
        String lastName,
        String phoneNumber,
        boolean active,
        boolean emailVerified,
        List<String> roles,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {}
