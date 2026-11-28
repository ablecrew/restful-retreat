package com.restfulretreat.api.assistant.dto;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record ConversationResponse(
        UUID id, String title, OffsetDateTime createdAt, OffsetDateTime updatedAt,
        List<AssistantMessageResponse> messages
) {}
