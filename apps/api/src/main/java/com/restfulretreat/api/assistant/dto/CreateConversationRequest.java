package com.restfulretreat.api.assistant.dto;

import jakarta.validation.constraints.Size;

public record CreateConversationRequest(
        @Size(max = 150, message = "Title must not exceed 150 characters")
        String title
) {}
