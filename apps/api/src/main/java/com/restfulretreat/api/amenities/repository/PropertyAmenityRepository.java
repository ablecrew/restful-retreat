
package com.restfulretreat.api.amenities.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public class PropertyAmenityRepository {

    private final JdbcTemplate jdbcTemplate;

    public PropertyAmenityRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<UUID> findAmenityIdsByPropertyId(UUID propertyId) {
        return jdbcTemplate.query(
                """
                SELECT amenity_id
                FROM property_amenities
                WHERE property_id = ?
                ORDER BY amenity_id
                """,
                (rs, rowNum) ->
                        rs.getObject("amenity_id", UUID.class),
                propertyId
        );
    }

    public boolean assign(UUID propertyId, UUID amenityId) {
        return jdbcTemplate.update(
                """
                INSERT INTO property_amenities (property_id, amenity_id)
                VALUES (?, ?)
                ON CONFLICT (property_id, amenity_id) DO NOTHING
                """,
                propertyId,
                amenityId
        ) > 0;
    }

    public boolean remove(UUID propertyId, UUID amenityId) {
        return jdbcTemplate.update(
                """
                DELETE FROM property_amenities
                WHERE property_id = ? AND amenity_id = ?
                """,
                propertyId,
                amenityId
        ) > 0;
    }
}
