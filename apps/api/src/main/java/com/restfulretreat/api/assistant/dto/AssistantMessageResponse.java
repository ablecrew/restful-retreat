package com.restfulretreat.api.assistant.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record AssistantMessageResponse(
        UUID id, String role, String content, OffsetDateTime createdAt
) {}
