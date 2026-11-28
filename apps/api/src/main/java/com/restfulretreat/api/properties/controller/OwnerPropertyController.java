
package com.restfulretreat.api.properties.controller;

import com.restfulretreat.api.properties.dto.CreatePropertyRequest;
import com.restfulretreat.api.properties.dto.OwnerPropertyResponse;
import com.restfulretreat.api.properties.service.PropertyService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/owner/properties")
public class OwnerPropertyController {

    private final PropertyService propertyService;

    public OwnerPropertyController(PropertyService propertyService) {
        this.propertyService = propertyService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public OwnerPropertyResponse createProperty(
            @Valid @RequestBody CreatePropertyRequest request,
            Authentication authentication
    ) {
        return propertyService.createProperty(
                request, authentication.getName());
    }

    @GetMapping
    public List<OwnerPropertyResponse> getMyProperties(
            Authentication authentication
    ) {
        return propertyService.getMyProperties(
                authentication.getName());
    }

    @GetMapping("/{id}")
    public OwnerPropertyResponse getMyProperty(
            @PathVariable UUID id,
            Authentication authentication
    ) {
        return propertyService.getMyProperty(
                id, authentication.getName());
    }


    @PutMapping("/{propertyId}")
    public OwnerPropertyResponse updateProperty(
            @PathVariable UUID propertyId,
            @Valid @RequestBody CreatePropertyRequest request,
            Authentication authentication) {

        return propertyService.updateMyProperty(
                propertyId,
                request,
                authentication.getName()
        );
    }

    @PostMapping("/{propertyId}/publish")
    public OwnerPropertyResponse publishProperty(
            @PathVariable UUID propertyId,
            Authentication authentication) {

        return propertyService.publishMyProperty(
                propertyId,
                authentication.getName()
        );
    }

}
