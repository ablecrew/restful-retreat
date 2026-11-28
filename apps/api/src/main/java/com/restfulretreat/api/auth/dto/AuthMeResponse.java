package com.restfulretreat.api.auth.dto;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record AuthMeResponse(
        UUID id,
        String email,
        String firstName,
        String lastName,
        String phoneNumber,
        List<String> roles,
        boolean emailVerified,
        OffsetDateTime createdAt
) {}