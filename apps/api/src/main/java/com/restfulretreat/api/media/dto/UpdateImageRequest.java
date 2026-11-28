package com.restfulretreat.api.media.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

public record UpdateImageRequest(
        @Size(max = 255) String altText,
        @Min(0) Integer sortOrder,
        Boolean primary
) {}
