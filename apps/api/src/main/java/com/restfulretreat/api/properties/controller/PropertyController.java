package com.restfulretreat.api.properties.controller;

import com.restfulretreat.api.properties.dto.PropertyResponse;
import com.restfulretreat.api.properties.service.PropertyService;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/properties")
public class PropertyController {

    private final PropertyService propertyService;

    public PropertyController(PropertyService propertyService) {
        this.propertyService = propertyService;
    }

    @GetMapping
    public List<PropertyResponse> getPublishedProperties() {
        return propertyService.getPublishedProperties();
    }

    @GetMapping("/{id}")
    public PropertyResponse getPublishedProperty(@PathVariable UUID id) {
        return propertyService.getPublishedProperty(id);
    }
}