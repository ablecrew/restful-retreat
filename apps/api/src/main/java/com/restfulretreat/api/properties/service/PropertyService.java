
package com.restfulretreat.api.properties.service;

import com.restfulretreat.api.properties.dto.CreatePropertyRequest;
import com.restfulretreat.api.properties.dto.OwnerPropertyResponse;
import com.restfulretreat.api.properties.dto.PropertyResponse;
import com.restfulretreat.api.properties.entity.Property;
import com.restfulretreat.api.properties.repository.PropertyRepository;
import com.restfulretreat.api.users.repository.AppUserRepository;
import com.restfulretreat.api.media.repository.PropertyImageRepository;
import com.restfulretreat.api.media.dto.ImageResponse;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

import static org.springframework.http.HttpStatus.FORBIDDEN;
import static org.springframework.http.HttpStatus.NOT_FOUND;
import static org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY;

@Service
@Transactional(readOnly = true)
public class PropertyService {

    private static final String PUBLISHED = "PUBLISHED";
    private static final String DRAFT = "DRAFT";

    private static final Set<String> PROPERTY_TYPES = Set.of(
            "HOTEL",
            "APARTMENT",
            "HOUSE",
            "VILLA",
            "HOSTEL",
            "GUESTHOUSE",
            "COTTAGE",
            "OTHER"
    );

    private final PropertyRepository propertyRepository;
    private final AppUserRepository appUserRepository;
    private final PropertyImageRepository imageRepository;

    public PropertyService(
            PropertyRepository propertyRepository,
            AppUserRepository appUserRepository,
            PropertyImageRepository imageRepository
    ) {
        this.propertyRepository = propertyRepository;
        this.appUserRepository = appUserRepository;
        this.imageRepository = imageRepository;
    }

    // Public endpoints

    public List<PropertyResponse> getPublishedProperties() {
        return propertyRepository.findByStatus(PUBLISHED)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    public PropertyResponse getPublishedProperty(UUID id) {
        Property property = propertyRepository
                .findByIdAndStatus(id, PUBLISHED)
                .orElseThrow(() ->
                        new ResponseStatusException(NOT_FOUND));

        return toResponse(property);
    }

    // Owner endpoints

    @Transactional
    public OwnerPropertyResponse createProperty(
            CreatePropertyRequest request,
            String authenticatedEmail
    ) {
        var user = appUserRepository.findByEmail(
                        normalizeEmail(authenticatedEmail)
                )
                .orElseThrow(() ->
                        new UsernameNotFoundException("User not found"));

        String type = request.propertyType().trim();

        if (!PROPERTY_TYPES.contains(type)) {
            throw new ResponseStatusException(
                    UNPROCESSABLE_ENTITY,
                    "Unsupported property type"
            );
        }

        Property property = new Property();

        // Ownership and initial status are server-controlled.
        property.setOwnerId(user.getId());
        property.setStatus(DRAFT);

        property.setName(request.name().trim());
        property.setDescription(request.description());
        property.setPropertyType(type);
        property.setAddressLine(request.addressLine());
        property.setCity(request.city().trim());
        property.setCounty(request.county());
        property.setCountry(request.country().trim());
        property.setPostalCode(request.postalCode());
        property.setLatitude(request.latitude());
        property.setLongitude(request.longitude());
        property.setCurrency(request.currency());
        property.setCheckInTime(request.checkInTime());
        property.setCheckOutTime(request.checkOutTime());
        property.setMaxGuests(request.maxGuests());
        property.setWholePropertyPricePerNight(
                request.wholePropertyPricePerNight()
        );

        Property savedProperty = propertyRepository.save(property);

        return toOwnerResponse(savedProperty);
    }


    @Transactional
    public OwnerPropertyResponse updateMyProperty(
            UUID propertyId,
            CreatePropertyRequest request,
            String authenticatedEmail) {

        var user = appUserRepository.findByEmail(normalizeEmail(authenticatedEmail))
                .orElseThrow(() -> new UsernameNotFoundException("User not found"));

        Property property = propertyRepository.findById(propertyId)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND));

        if (!property.getOwnerId().equals(user.getId())) {
            throw new ResponseStatusException(FORBIDDEN,
                    "You do not own this property");
        }

        if (!DRAFT.equals(property.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Only draft properties can be edited"
            );
        }

        String type = request.propertyType().trim();
        if (!PROPERTY_TYPES.contains(type)) {
            throw new ResponseStatusException(UNPROCESSABLE_ENTITY,
                    "Unsupported property type");
        }

        property.setName(request.name().trim());
        property.setDescription(request.description());
        property.setPropertyType(type);
        property.setAddressLine(request.addressLine());
        property.setCity(request.city().trim());
        property.setCounty(request.county());
        property.setCountry(request.country().trim());
        property.setPostalCode(request.postalCode());
        property.setLatitude(request.latitude());
        property.setLongitude(request.longitude());
        property.setCurrency(request.currency());
        property.setCheckInTime(request.checkInTime());
        property.setCheckOutTime(request.checkOutTime());
        property.setMaxGuests(request.maxGuests());
        property.setWholePropertyPricePerNight(
                request.wholePropertyPricePerNight()
        );

        return toOwnerResponse(propertyRepository.save(property));
    }

    @Transactional
    public OwnerPropertyResponse publishMyProperty(
            UUID propertyId,
            String authenticatedEmail) {

        var user = appUserRepository.findByEmail(normalizeEmail(authenticatedEmail))
                .orElseThrow(() -> new UsernameNotFoundException("User not found"));

        Property property = propertyRepository.findById(propertyId)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND));

        if (!property.getOwnerId().equals(user.getId())) {
            throw new ResponseStatusException(FORBIDDEN,
                    "You do not own this property");
        }

        if (!DRAFT.equals(property.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Only draft properties can be published"
            );
        }

        if (property.getName() == null || property.getName().isBlank()
                || property.getCity() == null || property.getCity().isBlank()
                || property.getCountry() == null || property.getCountry().isBlank()
                || property.getMaxGuests() == null || property.getMaxGuests() <= 0) {
            throw new ResponseStatusException(
                    UNPROCESSABLE_ENTITY,
                    "Complete the required property details before publishing"
            );
        }

        property.setStatus(PUBLISHED);

        return toOwnerResponse(propertyRepository.save(property));
    }


    public List<OwnerPropertyResponse> getMyProperties(
            String authenticatedEmail
    ) {
        var user = appUserRepository.findByEmail(
                        normalizeEmail(authenticatedEmail)
                )
                .orElseThrow(() ->
                        new UsernameNotFoundException("User not found"));

        return propertyRepository.findByOwnerId(user.getId())
                .stream()
                .map(this::toOwnerResponse)
                .toList();
    }

    public OwnerPropertyResponse getMyProperty(
            UUID propertyId,
            String authenticatedEmail
    ) {
        var user = appUserRepository.findByEmail(
                        normalizeEmail(authenticatedEmail)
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

        return toOwnerResponse(property);
    }

    // Response mappings


    private PropertyResponse toResponse(Property property) {
        return new PropertyResponse(
                property.getId(),
                property.getName(),
                property.getDescription(),
                property.getPropertyType(),
                property.getCity(),
                property.getCounty(),
                property.getCountry(),
                property.getAddressLine(),
                property.getLatitude(),
                property.getLongitude(),
                property.getCurrency(),
                property.getCheckInTime(),
                property.getCheckOutTime(),
                property.getMaxGuests(),
                property.getWholePropertyPricePerNight(),
                imageRepository.findByPropertyIdAndRoomIdIsNullOrderBySortOrderAscCreatedAtAsc(property.getId())
                        .stream().map(ImageResponse::from).toList()
        );
    }


    private OwnerPropertyResponse toOwnerResponse(Property property) {
        return new OwnerPropertyResponse(
                property.getId(),
                property.getName(),
                property.getDescription(),
                property.getPropertyType(),
                property.getStatus(),
                property.getAddressLine(),
                property.getCity(),
                property.getCounty(),
                property.getCountry(),
                property.getPostalCode(),
                property.getLatitude(),
                property.getLongitude(),
                property.getCurrency(),
                property.getCheckInTime(),
                property.getCheckOutTime(),
                property.getMaxGuests(),
                property.getWholePropertyPricePerNight(),
                imageRepository.findByPropertyIdAndRoomIdIsNullOrderBySortOrderAscCreatedAtAsc(property.getId())
                        .stream().map(ImageResponse::from).toList()
        );
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
