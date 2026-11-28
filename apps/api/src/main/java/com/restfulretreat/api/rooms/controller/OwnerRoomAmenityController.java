
package com.restfulretreat.api.rooms.controller;

import com.restfulretreat.api.rooms.service.RoomAmenityService;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping(
        "/api/v1/owner/properties/{propertyId}/rooms/{roomId}/amenities"
)
public class OwnerRoomAmenityController {

    private final RoomAmenityService roomAmenityService;

    public OwnerRoomAmenityController(
            RoomAmenityService roomAmenityService
    ) {
        this.roomAmenityService = roomAmenityService;
    }

    @GetMapping
    public ResponseEntity<List<UUID>> getRoomAmenities(
            @PathVariable UUID propertyId,
            @PathVariable UUID roomId,
            Authentication authentication
    ) {
        return ResponseEntity.ok(
                roomAmenityService.getRoomAmenityIds(
                        propertyId,
                        roomId,
                        authentication.getName()
                )
        );
    }

    @PutMapping("/{amenityId}")
    public ResponseEntity<List<UUID>> assignAmenity(
            @PathVariable UUID propertyId,
            @PathVariable UUID roomId,
            @PathVariable UUID amenityId,
            Authentication authentication
    ) {
        return ResponseEntity.ok(
                roomAmenityService.assignAmenity(
                        propertyId,
                        roomId,
                        amenityId,
                        authentication.getName()
                )
        );
    }

    @DeleteMapping("/{amenityId}")
    public ResponseEntity<Void> removeAmenity(
            @PathVariable UUID propertyId,
            @PathVariable UUID roomId,
            @PathVariable UUID amenityId,
            Authentication authentication
    ) {
        roomAmenityService.removeAmenity(
                propertyId,
                roomId,
                amenityId,
                authentication.getName()
        );

        return ResponseEntity.noContent().build();
    }
}
