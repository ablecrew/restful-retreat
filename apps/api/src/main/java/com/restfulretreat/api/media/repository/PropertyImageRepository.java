package com.restfulretreat.api.media.repository;

import com.restfulretreat.api.media.entity.PropertyImage;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PropertyImageRepository extends JpaRepository<PropertyImage, UUID> {
    List<PropertyImage> findByPropertyIdAndRoomIdIsNullOrderBySortOrderAscCreatedAtAsc(UUID propertyId);
    List<PropertyImage> findByPropertyIdAndRoomIdOrderBySortOrderAscCreatedAtAsc(UUID propertyId, UUID roomId);
    Optional<PropertyImage> findByIdAndPropertyId(UUID id, UUID propertyId);
    Optional<PropertyImage> findByIdAndPropertyIdAndRoomId(UUID id, UUID propertyId, UUID roomId);
    long countByPropertyIdAndRoomIdIsNull(UUID propertyId);
    long countByPropertyIdAndRoomId(UUID propertyId, UUID roomId);
    void deleteByPropertyIdAndRoomIdIsNull(UUID propertyId);
}
