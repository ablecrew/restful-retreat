
package com.restfulretreat.api.amenities.service;

import com.restfulretreat.api.amenities.entity.Amenity;
import com.restfulretreat.api.amenities.repository.AmenityRepository;
import com.restfulretreat.api.amenities.repository.PropertyAmenityRepository;
import com.restfulretreat.api.properties.entity.Property;
import com.restfulretreat.api.properties.repository.PropertyRepository;
import com.restfulretreat.api.users.repository.AppUserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;
import java.util.UUID;

import static org.springframework.http.HttpStatus.FORBIDDEN;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
@Transactional(readOnly = true)
public class PropertyAmenityService {

    private final PropertyAmenityRepository propertyAmenityRepository;
    private final PropertyRepository propertyRepository;
    private final AmenityRepository amenityRepository;
    private final AppUserRepository appUserRepository;

    public PropertyAmenityService(
            PropertyAmenityRepository propertyAmenityRepository,
            PropertyRepository propertyRepository,
            AmenityRepository amenityRepository,
            AppUserRepository appUserRepository
    ) {
        this.propertyAmenityRepository = propertyAmenityRepository;
        this.propertyRepository = propertyRepository;
        this.amenityRepository = amenityRepository;
        this.appUserRepository = appUserRepository;
    }

    public List<UUID> getPropertyAmenityIds(
            UUID propertyId,
            String authenticatedEmail
    ) {
        verifyOwnership(propertyId, authenticatedEmail);

        return propertyAmenityRepository
                .findAmenityIdsByPropertyId(propertyId);
    }

    @Transactional
    public List<UUID> assignAmenity(
            UUID propertyId,
            UUID amenityId,
            String authenticatedEmail
    ) {
        verifyOwnership(propertyId, authenticatedEmail);

        Amenity amenity = amenityRepository.findById(amenityId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                NOT_FOUND,
                                "Amenity not found"
                        ));

        propertyAmenityRepository.assign(propertyId, amenity.getId());

        return propertyAmenityRepository
                .findAmenityIdsByPropertyId(propertyId);
    }

    @Transactional
    public void removeAmenity(
            UUID propertyId,
            UUID amenityId,
            String authenticatedEmail
    ) {
        verifyOwnership(propertyId, authenticatedEmail);

        if (!amenityRepository.existsById(amenityId)) {
            throw new ResponseStatusException(
                    NOT_FOUND,
                    "Amenity not found"
            );
        }

        boolean removed = propertyAmenityRepository.remove(
                propertyId,
                amenityId
        );

        if (!removed) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Amenity is not assigned to this property"
            );
        }
    }

    private void verifyOwnership(
            UUID propertyId,
            String authenticatedEmail
    ) {
        var user = appUserRepository.findByEmail(
                        authenticatedEmail.trim().toLowerCase(Locale.ROOT)
                )
                .orElseThrow(() ->
                        new UsernameNotFoundException("User not found"));

        Property property = propertyRepository.findById(propertyId)
                .orElseThrow(() ->
                        new ResponseStatusException(NOT_FOUND));

        if (!property.getOwnerId().equals(user.getId())) {
            throw new ResponseStatusException(
                    FORBIDDEN,
                    "You do not own this property"
            );
        }
    }
}
