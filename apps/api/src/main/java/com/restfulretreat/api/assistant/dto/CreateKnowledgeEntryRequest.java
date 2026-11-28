package com.restfulretreat.api.assistant.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateKnowledgeEntryRequest(
        @NotBlank @Size(max = 200, message = "Title must not exceed 200 characters") String title,
        @NotBlank @Size(max = 20000, message = "Content must not exceed 20000 characters") String content,
        @Size(max = 100, message = "Category must not exceed 100 characters") String category
) {}
