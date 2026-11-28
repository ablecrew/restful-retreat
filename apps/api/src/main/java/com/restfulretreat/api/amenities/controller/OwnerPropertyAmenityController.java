
package com.restfulretreat.api.amenities.controller;

import com.restfulretreat.api.amenities.service.PropertyAmenityService;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/owner/properties/{propertyId}/amenities")
public class OwnerPropertyAmenityController {

    private final PropertyAmenityService propertyAmenityService;

    public OwnerPropertyAmenityController(
            PropertyAmenityService propertyAmenityService
    ) {
        this.propertyAmenityService = propertyAmenityService;
    }

    @GetMapping
    public ResponseEntity<List<UUID>> getAmenities(
            @PathVariable UUID propertyId,
            Authentication authentication
    ) {
        return ResponseEntity.ok(
                propertyAmenityService.getPropertyAmenityIds(
                        propertyId,
                        authentication.getName()
                )
        );
    }

    @PutMapping("/{amenityId}")
    public ResponseEntity<List<UUID>> assignAmenity(
            @PathVariable UUID propertyId,
            @PathVariable UUID amenityId,
            Authentication authentication
    ) {
        return ResponseEntity.ok(
                propertyAmenityService.assignAmenity(
                        propertyId,
                        amenityId,
                        authentication.getName()
                )
        );
    }

    @DeleteMapping("/{amenityId}")
    public ResponseEntity<Void> removeAmenity(
            @PathVariable UUID propertyId,
            @PathVariable UUID amenityId,
            Authentication authentication
    ) {
        propertyAmenityService.removeAmenity(
                propertyId,
                amenityId,
                authentication.getName()
        );

        return ResponseEntity.noContent().build();
    }
}
