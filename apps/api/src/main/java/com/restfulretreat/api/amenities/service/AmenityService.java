
package com.restfulretreat.api.amenities.service;

import com.restfulretreat.api.amenities.dto.AmenityResponse;
import com.restfulretreat.api.amenities.dto.CreateAmenityRequest;
import com.restfulretreat.api.amenities.dto.UpdateAmenityRequest;
import com.restfulretreat.api.amenities.entity.Amenity;
import com.restfulretreat.api.amenities.repository.AmenityRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@Transactional
public class AmenityService {

    private final AmenityRepository amenityRepository;

    public AmenityService(AmenityRepository amenityRepository) {
        this.amenityRepository = amenityRepository;
    }

    @Transactional(readOnly = true)
    public List<AmenityResponse> getAllAmenities() {
        return amenityRepository.findAll()
                .stream()
                .map(AmenityResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public AmenityResponse getAmenity(UUID id) {
        return AmenityResponse.from(findAmenity(id));
    }

    public AmenityResponse createAmenity(CreateAmenityRequest request) {
        String name = normalizeName(request.name());

        if (amenityRepository.existsByName(name)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "An amenity with this name already exists"
            );
        }

        Amenity amenity = new Amenity();
        amenity.setName(name);
        amenity.setDescription(normalizeDescription(request.description()));

        return AmenityResponse.from(amenityRepository.saveAndFlush(amenity));
    }

    public AmenityResponse updateAmenity(
            UUID id,
            UpdateAmenityRequest request
    ) {
        Amenity amenity = findAmenity(id);
        String name = normalizeName(request.name());

        amenityRepository.findByName(name)
                .filter(existing -> !existing.getId().equals(id))
                .ifPresent(existing -> {
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "An amenity with this name already exists"
                    );
                });

        amenity.setName(name);
        amenity.setDescription(normalizeDescription(request.description()));

        return AmenityResponse.from(amenityRepository.saveAndFlush(amenity));
    }

    public void deleteAmenity(UUID id) {
        Amenity amenity = findAmenity(id);

        try {
            amenityRepository.delete(amenity);
            amenityRepository.flush();
        } catch (org.springframework.dao.DataIntegrityViolationException ex) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This amenity is assigned to a property or room and cannot be deleted",
                    ex
            );
        }
    }

    private Amenity findAmenity(UUID id) {
        return amenityRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Amenity not found"
                ));
    }

    private String normalizeName(String name) {
        return name.trim();
    }

    private String normalizeDescription(String description) {
        if (description == null || description.isBlank()) {
            return null;
        }
        return description.trim();
    }
}
