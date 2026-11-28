package com.restfulretreat.api.rooms.controller;

import com.restfulretreat.api.rooms.dto.RoomResponse;
import com.restfulretreat.api.rooms.service.RoomService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/properties/{propertyId}/rooms")
public class PublicPropertyRoomController {
    private final RoomService roomService;
    public PublicPropertyRoomController(RoomService roomService) { this.roomService = roomService; }

    @GetMapping
    public List<RoomResponse> getPublishedRooms(@PathVariable UUID propertyId) {
        return roomService.getPublishedRooms(propertyId);
    }
}
