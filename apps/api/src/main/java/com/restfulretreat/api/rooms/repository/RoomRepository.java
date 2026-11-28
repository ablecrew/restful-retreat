
package com.restfulretreat.api.rooms.repository;

import com.restfulretreat.api.rooms.entity.Room;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

import java.util.List;
import java.util.UUID;

public interface RoomRepository extends JpaRepository<Room, UUID> {

    List<Room> findByPropertyId(UUID propertyId);

    List<Room> findByPropertyIdAndStatus(
            UUID propertyId,
            String status
    );

    List<Room> findByPropertyIdAndCapacityGreaterThanEqual(
            UUID propertyId,
            Integer guests
    );

    Optional<Room> findByIdAndPropertyId(UUID id, UUID propertyId);
}
