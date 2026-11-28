
package com.restfulretreat.api.rooms.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public class RoomAmenityRepository {

    private final JdbcTemplate jdbcTemplate;

    public RoomAmenityRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<UUID> findAmenityIdsByRoomId(UUID roomId) {
        return jdbcTemplate.query(
                """
                SELECT amenity_id
                FROM room_amenities
                WHERE room_id = ?
                ORDER BY amenity_id
                """,
                (rs, rowNum) ->
                        rs.getObject("amenity_id", UUID.class),
                roomId
        );
    }

    public boolean assign(UUID roomId, UUID amenityId) {
        return jdbcTemplate.update(
                """
                INSERT INTO room_amenities (room_id, amenity_id)
                VALUES (?, ?)
                ON CONFLICT (room_id, amenity_id) DO NOTHING
                """,
                roomId,
                amenityId
        ) > 0;
    }

    public boolean remove(UUID roomId, UUID amenityId) {
        return jdbcTemplate.update(
                """
                DELETE FROM room_amenities
                WHERE room_id = ? AND amenity_id = ?
                """,
                roomId,
                amenityId
        ) > 0;
    }
}
