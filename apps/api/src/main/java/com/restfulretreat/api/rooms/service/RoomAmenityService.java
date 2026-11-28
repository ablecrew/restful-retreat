
package com.restfulretreat.api.rooms.service;

import com.restfulretreat.api.amenities.repository.AmenityRepository;
import com.restfulretreat.api.users.repository.AppUserRepository;
import com.restfulretreat.api.rooms.entity.Room;
import com.restfulretreat.api.rooms.repository.RoomAmenityRepository;
import com.restfulretreat.api.rooms.repository.RoomRepository;
import com.restfulretreat.api.properties.entity.Property;
import com.restfulretreat.api.properties.repository.PropertyRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class RoomAmenityService {

    private final RoomAmenityRepository roomAmenityRepository;
    private final RoomRepository roomRepository;
    private final PropertyRepository propertyRepository;
    private final AmenityRepository amenityRepository;
    private final AppUserRepository appUserRepository;

    public RoomAmenityService(
            RoomAmenityRepository roomAmenityRepository,
            RoomRepository roomRepository,
            PropertyRepository propertyRepository,
            AmenityRepository amenityRepository,
            AppUserRepository appUserRepository
    ) {
        this.roomAmenityRepository = roomAmenityRepository;
        this.roomRepository = roomRepository;
        this.propertyRepository = propertyRepository;
        this.amenityRepository = amenityRepository;
        this.appUserRepository = appUserRepository;
    }

    @Transactional(readOnly = true)
    public List<UUID> getRoomAmenityIds(
            UUID propertyId,
            UUID roomId,
            String authenticatedEmail
    ) {
        verifyRoomOwnership(propertyId, roomId, authenticatedEmail);
        return roomAmenityRepository.findAmenityIdsByRoomId(roomId);
    }

    @Transactional
    public List<UUID> assignAmenity(
            UUID propertyId,
            UUID roomId,
            UUID amenityId,
            String authenticatedEmail
    ) {
        verifyRoomOwnership(propertyId, roomId, authenticatedEmail);

        if (!amenityRepository.existsById(amenityId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND, "Amenity not found"
            );
        }

        roomAmenityRepository.assign(roomId, amenityId);
        return roomAmenityRepository.findAmenityIdsByRoomId(roomId);
    }

    @Transactional
    public void removeAmenity(
            UUID propertyId,
            UUID roomId,
            UUID amenityId,
            String authenticatedEmail
    ) {
        verifyRoomOwnership(propertyId, roomId, authenticatedEmail);

        if (!amenityRepository.existsById(amenityId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND, "Amenity not found"
            );
        }

        boolean removed = roomAmenityRepository.remove(roomId, amenityId);

        if (!removed) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Amenity assignment not found for this room"
            );
        }
    }

    private void verifyRoomOwnership(
            UUID propertyId,
            UUID roomId,
            String authenticatedEmail
    ) {
        String normalizedEmail = authenticatedEmail
                .trim()
                .toLowerCase(Locale.ROOT);

        var user = appUserRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "User not found"
                ));

        Property property = propertyRepository.findById(propertyId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Property not found"
                ));

        if (!property.getOwnerId().equals(user.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You do not own this property"
            );
        }

        Room room = roomRepository.findByIdAndPropertyId(roomId, propertyId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Room not found for this property"
                ));
    }
}
