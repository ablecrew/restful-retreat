
package com.restfulretreat.api.amenities.controller;

import com.restfulretreat.api.amenities.dto.AmenityResponse;
import com.restfulretreat.api.amenities.dto.CreateAmenityRequest;
import com.restfulretreat.api.amenities.dto.UpdateAmenityRequest;
import com.restfulretreat.api.amenities.service.AmenityService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/amenities")
public class AmenityController {

    private final AmenityService amenityService;

    public AmenityController(AmenityService amenityService) {
        this.amenityService = amenityService;
    }

    @GetMapping
    public List<AmenityResponse> getAllAmenities() {
        return amenityService.getAllAmenities();
    }

    @GetMapping("/{id}")
    public AmenityResponse getAmenity(@PathVariable UUID id) {
        return amenityService.getAmenity(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public AmenityResponse createAmenity(
            @Valid @RequestBody CreateAmenityRequest request
    ) {
        return amenityService.createAmenity(request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public AmenityResponse updateAmenity(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateAmenityRequest request
    ) {
        return amenityService.updateAmenity(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public void deleteAmenity(@PathVariable UUID id) {
        amenityService.deleteAmenity(id);
    }
}
