package com.restfulretreat.api.assistant.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record ConversationSummaryResponse(
        UUID id, String title, OffsetDateTime createdAt, OffsetDateTime updatedAt
) {}
