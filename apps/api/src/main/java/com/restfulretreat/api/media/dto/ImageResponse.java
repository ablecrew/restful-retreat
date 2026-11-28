package com.restfulretreat.api.media.dto;

import com.restfulretreat.api.media.entity.PropertyImage;
import java.time.OffsetDateTime;
import java.util.UUID;

public record ImageResponse(
        UUID id,
        UUID propertyId,
        UUID roomId,
        String url,
        String alt,
        Integer sortOrder,
        Boolean primary,
        OffsetDateTime createdAt
) {
    public static ImageResponse from(PropertyImage image) {
        return new ImageResponse(image.getId(), image.getPropertyId(), image.getRoomId(),
                image.getPublicUrl(), image.getAltText(), image.getSortOrder(),
                image.getPrimary(), image.getCreatedAt());
    }
}
