package com.restfulretreat.api.admin.controller;

import com.restfulretreat.api.admin.dto.AdminPropertyResponse;
import com.restfulretreat.api.admin.dto.UpdatePropertyStatusRequest;
import com.restfulretreat.api.admin.service.AdminPropertyService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/properties")
@PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
public class AdminPropertyController {

    private final AdminPropertyService propertyService;

    public AdminPropertyController(AdminPropertyService propertyService) {
        this.propertyService = propertyService;
    }

    @GetMapping
    public Page<AdminPropertyResponse> listProperties(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        if (page < 0 || size < 1 || size > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "page must be >= 0 and size must be between 1 and 100");
        }
        Pageable pageable = PageRequest.of(page, size,
                Sort.by(Sort.Direction.DESC, "createdAt"));
        return propertyService.listProperties(status, search, pageable);
    }

    @PostMapping("/{id}/status")
    public AdminPropertyResponse updateStatus(
            @PathVariable UUID id,
            @Valid @RequestBody UpdatePropertyStatusRequest request
    ) {
        return propertyService.updateStatus(id, request);
    }
}
