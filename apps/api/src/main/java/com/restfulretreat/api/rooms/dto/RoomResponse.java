
package com.restfulretreat.api.rooms.dto;

import com.restfulretreat.api.rooms.entity.Room;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;
import java.util.List;
import com.restfulretreat.api.media.dto.ImageResponse;

public record RoomResponse(
        UUID id,
        UUID propertyId,
        String name,
        String description,
        String roomType,
        String status,
        Integer capacity,
        Integer quantity,
        BigDecimal pricePerNight,
        String currency,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt,
        List<ImageResponse> images
) {

    public static RoomResponse from(Room room, List<ImageResponse> images) {
        return new RoomResponse(
                room.getId(),
                room.getPropertyId(),
                room.getName(),
                room.getDescription(),
                room.getRoomType(),
                room.getStatus(),
                room.getCapacity(),
                room.getQuantity(),
                room.getPricePerNight(),
                room.getCurrency(),
                room.getCreatedAt(),
                room.getUpdatedAt(),
                images
        );
    }
}
