package com.restfulretreat.api.assistant.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SendAssistantMessageRequest(
        @NotBlank(message = "Message is required")
        @Size(max = 8000, message = "Message must not exceed 8000 characters")
        String message
) {}
