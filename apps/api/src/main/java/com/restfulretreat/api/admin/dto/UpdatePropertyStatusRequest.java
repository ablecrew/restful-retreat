package com.restfulretreat.api.admin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdatePropertyStatusRequest(
        @NotBlank
        @Size(max = 20)
        String status
) {}
