package com.restfulretreat.api.properties.repository;

import com.restfulretreat.api.properties.entity.Property;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PropertyRepository extends JpaRepository<Property, UUID> {

    List<Property> findByOwnerId(UUID ownerId);

    Optional<Property> findByIdAndOwnerId(UUID id, UUID ownerId);

    List<Property> findByStatus(String status);

    List<Property> findByCityIgnoreCase(String city);

    List<Property> findByCountryIgnoreCase(String country);

    Optional<Property> findByIdAndStatus(UUID id, String status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Property p WHERE p.id = :propertyId")
    Optional<Property> findByIdForUpdate(@Param("propertyId") UUID propertyId);
}
