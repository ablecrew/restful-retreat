
package com.restfulretreat.api.amenities.repository;

import com.restfulretreat.api.amenities.entity.Amenity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface AmenityRepository
        extends JpaRepository<Amenity, UUID> {

    Optional<Amenity> findByName(String name);

    boolean existsByName(String name);
}
