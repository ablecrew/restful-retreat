package com.restfulretreat.api.assistant.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record KnowledgeEntryResponse(
        UUID id, String title, String content, String category, boolean active,
        OffsetDateTime createdAt, OffsetDateTime updatedAt
) {}
