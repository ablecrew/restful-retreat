package com.restfulretreat.api.admin.service;

import com.restfulretreat.api.admin.dto.AdminPropertyResponse;
import com.restfulretreat.api.admin.dto.UpdatePropertyStatusRequest;
import com.restfulretreat.api.properties.entity.Property;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.TypedQuery;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class AdminPropertyService {

    private static final Set<String> ALLOWED_STATUSES = Set.of(
            "DRAFT", "PUBLISHED", "SUSPENDED", "ARCHIVED"
    );

    private final EntityManager entityManager;

    public AdminPropertyService(EntityManager entityManager) {
        this.entityManager = entityManager;
    }

    public Page<AdminPropertyResponse> listProperties(
            String status, String search, Pageable pageable
    ) {
        String normalizedStatus = normalizeOptionalStatus(status);
        String normalizedSearch = search == null || search.isBlank()
                ? null : "%" + search.trim().toLowerCase(Locale.ROOT) + "%";

        String where = " WHERE (:status IS NULL OR UPPER(p.status) = :status) " +
                "AND (:search IS NULL OR LOWER(p.name) LIKE :search " +
                "OR LOWER(p.city) LIKE :search OR LOWER(p.country) LIKE :search)";

        TypedQuery<Property> query = entityManager.createQuery(
                "SELECT p FROM Property p" + where + " ORDER BY p.createdAt DESC, p.id",
                Property.class
        );
        query.setParameter("status", normalizedStatus);
        query.setParameter("search", normalizedSearch);
        query.setFirstResult(Math.toIntExact(pageable.getOffset()));
        query.setMaxResults(pageable.getPageSize());

        Long total = entityManager.createQuery(
                        "SELECT COUNT(p) FROM Property p" + where, Long.class
                ).setParameter("status", normalizedStatus)
                .setParameter("search", normalizedSearch)
                .getSingleResult();

        return new PageImpl<>(query.getResultList().stream()
                .map(this::toResponse).toList(), pageable, total);
    }

    @Transactional
    public AdminPropertyResponse updateStatus(
            UUID propertyId, UpdatePropertyStatusRequest request
    ) {
        String status = normalizeOptionalStatus(request.status());
        if (status == null || !ALLOWED_STATUSES.contains(status)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Unsupported property status. Allowed values: " + ALLOWED_STATUSES);
        }

        Property property = entityManager.find(
                Property.class, propertyId, LockModeType.PESSIMISTIC_WRITE
        );
        if (property == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Property not found");
        }

        property.setStatus(status);
        entityManager.flush();
        return toResponse(property);
    }

    private String normalizeOptionalStatus(String status) {
        return status == null || status.isBlank()
                ? null : status.trim().toUpperCase(Locale.ROOT);
    }

    private AdminPropertyResponse toResponse(Property p) {
        return new AdminPropertyResponse(
                p.getId(), p.getOwnerId(), p.getName(), p.getDescription(),
                p.getPropertyType(), p.getStatus(), p.getAddressLine(), p.getCity(),
                p.getCounty(), p.getCountry(), p.getPostalCode(), p.getLatitude(),
                p.getLongitude(), p.getCurrency(), p.getCheckInTime(),
                p.getCheckOutTime(), p.getMaxGuests(),
                p.getWholePropertyPricePerNight(), p.getCreatedAt(), p.getUpdatedAt()
        );
    }
}
