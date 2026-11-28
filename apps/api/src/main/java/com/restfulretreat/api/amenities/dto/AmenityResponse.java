
package com.restfulretreat.api.amenities.dto;

import com.restfulretreat.api.amenities.entity.Amenity;

import java.time.Instant;
import java.util.UUID;

public record AmenityResponse(
        UUID id,
        String name,
        String description,
        Instant createdAt
) {
    public static AmenityResponse from(Amenity amenity) {
        return new AmenityResponse(
                amenity.getId(),
                amenity.getName(),
                amenity.getDescription(),
                amenity.getCreatedAt()
        );
    }
}
