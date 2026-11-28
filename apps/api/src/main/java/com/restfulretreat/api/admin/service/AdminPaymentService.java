package com.restfulretreat.api.admin.service;

import com.restfulretreat.api.admin.dto.AdminPaymentResponse;
import com.restfulretreat.api.bookings.entity.Booking;
import com.restfulretreat.api.payments.entity.Payment;
import com.restfulretreat.api.properties.entity.Property;
import jakarta.persistence.EntityManager;
import jakarta.persistence.TypedQuery;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
@Transactional(readOnly = true)
public class AdminPaymentService {

    private final EntityManager entityManager;

    public AdminPaymentService(EntityManager entityManager) {
        this.entityManager = entityManager;
    }

    public Page<AdminPaymentResponse> listPayments(
            String status, String provider, Pageable pageable
    ) {
        String normalizedStatus = normalize(status);
        String normalizedProvider = normalize(provider);
        String where = " WHERE (:status IS NULL OR UPPER(p.status) = :status) " +
                "AND (:provider IS NULL OR UPPER(p.provider) = :provider)";

        TypedQuery<Object[]> query = entityManager.createQuery(
                "SELECT p, b, pr FROM Payment p " +
                        "JOIN Booking b ON b.id = p.bookingId " +
                        "JOIN Property pr ON pr.id = b.propertyId" + where +
                        " ORDER BY p.createdAt DESC, p.id", Object[].class
        );
        query.setParameter("status", normalizedStatus);
        query.setParameter("provider", normalizedProvider);
        query.setFirstResult(Math.toIntExact(pageable.getOffset()));
        query.setMaxResults(pageable.getPageSize());

        Long total = entityManager.createQuery(
                        "SELECT COUNT(p) FROM Payment p JOIN Booking b ON b.id = p.bookingId " + where,
                        Long.class
                ).setParameter("status", normalizedStatus)
                .setParameter("provider", normalizedProvider)
                .getSingleResult();

        return new PageImpl<>(query.getResultList().stream().map(row ->
                toResponse((Payment) row[0], (Booking) row[1], (Property) row[2])
        ).toList(), pageable, total);
    }

    private String normalize(String value) {
        return value == null || value.isBlank()
                ? null : value.trim().toUpperCase(Locale.ROOT);
    }

    private AdminPaymentResponse toResponse(Payment p, Booking b, Property property) {
        return new AdminPaymentResponse(
                p.getId(), p.getBookingId(), b.getBookingReference(), b.getGuestId(),
                b.getPropertyId(), property.getName(), p.getProvider(),
                p.getProviderReference(), p.getStatus(), p.getAmount(), p.getCurrency(),
                p.getPaymentMethod(), p.getTransactionReference(), p.getFailureReason(),
                p.getInitiatedAt(), p.getCompletedAt(), p.getCreatedAt(), p.getUpdatedAt()
        );
    }
}
