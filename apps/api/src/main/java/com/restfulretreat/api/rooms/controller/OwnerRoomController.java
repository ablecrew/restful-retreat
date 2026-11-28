
package com.restfulretreat.api.rooms.controller;

import com.restfulretreat.api.rooms.dto.CreateRoomRequest;
import com.restfulretreat.api.rooms.dto.RoomResponse;
import com.restfulretreat.api.rooms.dto.UpdateRoomRequest;
import com.restfulretreat.api.rooms.service.RoomService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@Validated
@RequestMapping("/api/v1/owner/properties/{propertyId}/rooms")
public class OwnerRoomController {

    private final RoomService roomService;

    public OwnerRoomController(RoomService roomService) {
        this.roomService = roomService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RoomResponse createRoom(
            @PathVariable UUID propertyId,
            @Valid @RequestBody CreateRoomRequest request,
            Authentication authentication
    ) {
        return roomService.createRoom(
                propertyId, request, authentication.getName()
        );
    }

    @GetMapping
    public List<RoomResponse> getRooms(
            @PathVariable UUID propertyId,
            Authentication authentication
    ) {
        return roomService.getRooms(
                propertyId, authentication.getName()
        );
    }

    @GetMapping("/{roomId}")
    public RoomResponse getRoom(
            @PathVariable UUID propertyId,
            @PathVariable UUID roomId,
            Authentication authentication
    ) {
        return roomService.getRoom(
                propertyId, roomId, authentication.getName()
        );
    }

    @PutMapping("/{roomId}")
    public RoomResponse updateRoom(
            @PathVariable UUID propertyId,
            @PathVariable UUID roomId,
            @Valid @RequestBody UpdateRoomRequest request,
            Authentication authentication
    ) {
        return roomService.updateRoom(
                propertyId, roomId, request, authentication.getName()
        );
    }

    @PatchMapping("/{roomId}/status")
    public RoomResponse updateRoomStatus(
            @PathVariable UUID propertyId,
            @PathVariable UUID roomId,
            @RequestBody StatusRequest request,
            Authentication authentication
    ) {
        return roomService.updateRoomStatus(
                propertyId,
                roomId,
                request.status(),
                authentication.getName()
        );
    }

    public record StatusRequest(@NotBlank String status) {
    }
}
