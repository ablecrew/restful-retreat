
package com.restfulretreat.api.rooms.service;

import com.restfulretreat.api.properties.entity.Property;
import com.restfulretreat.api.properties.repository.PropertyRepository;
import com.restfulretreat.api.rooms.dto.CreateRoomRequest;
import com.restfulretreat.api.rooms.dto.RoomResponse;
import com.restfulretreat.api.rooms.dto.UpdateRoomRequest;
import com.restfulretreat.api.rooms.entity.Room;
import com.restfulretreat.api.rooms.repository.RoomRepository;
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
public class RoomService {

    private static final Set<String> ROOM_TYPES = Set.of(
            "STANDARD", "DELUXE", "SUITE", "DORMITORY",
            "PRIVATE", "ENTIRE_UNIT", "OTHER"
    );

    private static final Set<String> ROOM_STATUSES = Set.of(
            "ACTIVE", "INACTIVE", "MAINTENANCE"
    );

    private final RoomRepository roomRepository;
    private final PropertyRepository propertyRepository;
    private final AppUserRepository appUserRepository;
    private final PropertyImageRepository imageRepository;

    public RoomService(
            RoomRepository roomRepository,
            PropertyRepository propertyRepository,
            AppUserRepository appUserRepository,
            PropertyImageRepository imageRepository
    ) {
        this.roomRepository = roomRepository;
        this.propertyRepository = propertyRepository;
        this.appUserRepository = appUserRepository;
        this.imageRepository = imageRepository;
    }

    @Transactional
    public RoomResponse createRoom(
            UUID propertyId,
            CreateRoomRequest request,
            String authenticatedEmail
    ) {
        requireOwnedProperty(propertyId, authenticatedEmail);
        validateRoomType(request.roomType());

        Room room = new Room();
        room.setPropertyId(propertyId);
        room.setName(request.name().trim());
        room.setDescription(request.description());
        room.setRoomType(request.roomType().trim());
        room.setStatus("ACTIVE");
        room.setCapacity(request.capacity());
        room.setQuantity(request.quantity());
        room.setPricePerNight(request.pricePerNight());
        room.setCurrency(request.currency());

        return toResponse(roomRepository.save(room));
    }

    public List<RoomResponse> getPublishedRooms(UUID propertyId) {
        propertyRepository.findByIdAndStatus(propertyId, "PUBLISHED")
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
        return roomRepository.findByPropertyIdAndStatus(propertyId, "ACTIVE")
                .stream().map(this::toResponse).toList();
    }

    public List<RoomResponse> getRooms(
            UUID propertyId,
            String authenticatedEmail
    ) {
        requireOwnedProperty(propertyId, authenticatedEmail);

        return roomRepository.findByPropertyId(propertyId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    public RoomResponse getRoom(
            UUID propertyId,
            UUID roomId,
            String authenticatedEmail
    ) {
        requireOwnedProperty(propertyId, authenticatedEmail);
        return toResponse(findRoom(propertyId, roomId));
    }

    @Transactional
    public RoomResponse updateRoom(
            UUID propertyId,
            UUID roomId,
            UpdateRoomRequest request,
            String authenticatedEmail
    ) {
        requireOwnedProperty(propertyId, authenticatedEmail);

        Room room = findRoom(propertyId, roomId);
        validateRoomType(request.roomType());

        room.setName(request.name().trim());
        room.setDescription(request.description());
        room.setRoomType(request.roomType().trim());
        room.setCapacity(request.capacity());
        room.setQuantity(request.quantity());
        room.setPricePerNight(request.pricePerNight());
        room.setCurrency(request.currency());

        return toResponse(roomRepository.save(room));
    }

    @Transactional
    public RoomResponse updateRoomStatus(
            UUID propertyId,
            UUID roomId,
            String status,
            String authenticatedEmail
    ) {
        requireOwnedProperty(propertyId, authenticatedEmail);

        String normalizedStatus = status == null
                ? ""
                : status.trim().toUpperCase(Locale.ROOT);

        if (!ROOM_STATUSES.contains(normalizedStatus)) {
            throw new ResponseStatusException(
                    UNPROCESSABLE_ENTITY,
                    "Unsupported room status"
            );
        }

        Room room = findRoom(propertyId, roomId);
        room.setStatus(normalizedStatus);

        return toResponse(roomRepository.save(room));
    }

    private RoomResponse toResponse(Room room) {
        return RoomResponse.from(room, imageRepository
                .findByPropertyIdAndRoomIdOrderBySortOrderAscCreatedAtAsc(room.getPropertyId(), room.getId())
                .stream().map(ImageResponse::from).toList());
    }

    private Room findRoom(UUID propertyId, UUID roomId) {
        return roomRepository.findByIdAndPropertyId(roomId, propertyId)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
    }

    private void validateRoomType(String roomType) {
        String normalizedType = roomType == null
                ? ""
                : roomType.trim().toUpperCase(Locale.ROOT);

        if (!ROOM_TYPES.contains(normalizedType)) {
            throw new ResponseStatusException(
                    UNPROCESSABLE_ENTITY,
                    "Unsupported room type"
            );
        }
    }

    private Property requireOwnedProperty(
            UUID propertyId,
            String authenticatedEmail
    ) {
        var user = appUserRepository.findByEmail(
                        authenticatedEmail.trim().toLowerCase(Locale.ROOT)
                )
                .orElseThrow(() ->
                        new UsernameNotFoundException("User not found"));

        Property property = propertyRepository.findById(propertyId)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND));

        if (!property.getOwnerId().equals(user.getId())) {
            throw new ResponseStatusException(
                    FORBIDDEN,
                    "You do not own this property"
            );
        }

        return property;
    }
}
