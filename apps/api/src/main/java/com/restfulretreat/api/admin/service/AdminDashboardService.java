package com.restfulretreat.api.admin.service;

import com.restfulretreat.api.admin.dto.AdminDashboardStatsResponse;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

@Service
public class AdminDashboardService {

    @PersistenceContext
    private EntityManager entityManager;

    @Transactional(readOnly = true)
    public AdminDashboardStatsResponse getStats() {
        Object[] users = (Object[]) entityManager.createNativeQuery("""
                SELECT
                    COUNT(DISTINCT u.id),
                    COUNT(DISTINCT u.id) FILTER (WHERE u.is_active = TRUE),
                    COUNT(DISTINCT u.id) FILTER (WHERE u.is_active = FALSE),
                    COUNT(DISTINCT u.id) FILTER (WHERE u.email_verified = TRUE),
                    COUNT(DISTINCT u.id) FILTER (WHERE u.email_verified = FALSE),
                    COUNT(DISTINCT ur.user_id) FILTER (WHERE r.name = 'OWNER'),
                    COUNT(DISTINCT ur.user_id) FILTER (WHERE r.name = 'ADMIN')
                FROM app_users u
                LEFT JOIN user_roles ur ON ur.user_id = u.id
                LEFT JOIN roles r ON r.id = ur.role_id
                """).getSingleResult();

        Object[] properties = (Object[]) entityManager.createNativeQuery("""
                SELECT
                    COUNT(*),
                    COUNT(*) FILTER (WHERE status = 'DRAFT'),
                    COUNT(*) FILTER (WHERE status = 'PUBLISHED'),
                    COUNT(*) FILTER (WHERE status = 'SUSPENDED'),
                    COUNT(*) FILTER (WHERE status = 'ARCHIVED')
                FROM properties
                """).getSingleResult();

        Object[] bookings = (Object[]) entityManager.createNativeQuery("""
                SELECT
                    COUNT(*),
                    COUNT(*) FILTER (WHERE status = 'PENDING'),
                    COUNT(*) FILTER (WHERE status = 'CONFIRMED'),
                    COUNT(*) FILTER (WHERE status = 'COMPLETED'),
                    COUNT(*) FILTER (WHERE status = 'CANCELLED'),
                    COUNT(*) FILTER (WHERE status = 'REJECTED'),
                    COUNT(*) FILTER (WHERE status = 'EXPIRED')
                FROM bookings
                """).getSingleResult();

        Object[] payments = (Object[]) entityManager.createNativeQuery("""
                SELECT
                    COUNT(*),
                    COUNT(*) FILTER (WHERE status = 'PENDING'),
                    COUNT(*) FILTER (WHERE status = 'PROCESSING'),
                    COUNT(*) FILTER (WHERE status = 'SUCCESS'),
                    COUNT(*) FILTER (WHERE status = 'FAILED'),
                    COUNT(*) FILTER (WHERE status = 'CANCELLED'),
                    COUNT(*) FILTER (WHERE status = 'REFUNDED')
                FROM payments
                """).getSingleResult();

        @SuppressWarnings("unchecked")
        List<Object[]> revenueRows = entityManager.createNativeQuery("""
                SELECT currency, COALESCE(SUM(amount), 0)
                FROM payments
                WHERE status = 'SUCCESS'
                GROUP BY currency
                ORDER BY currency
                """).getResultList();

        List<AdminDashboardStatsResponse.RevenueByCurrency> revenue = revenueRows.stream()
                .map(row -> new AdminDashboardStatsResponse.RevenueByCurrency(
                        (String) row[0], (BigDecimal) row[1]))
                .toList();

        return new AdminDashboardStatsResponse(
                OffsetDateTime.now(),
                new AdminDashboardStatsResponse.UserStats(
                        number(users[0]), number(users[1]), number(users[2]),
                        number(users[3]), number(users[4]), number(users[5]), number(users[6])),
                new AdminDashboardStatsResponse.PropertyStats(
                        number(properties[0]), number(properties[1]), number(properties[2]),
                        number(properties[3]), number(properties[4])),
                new AdminDashboardStatsResponse.BookingStats(
                        number(bookings[0]), number(bookings[1]), number(bookings[2]),
                        number(bookings[3]), number(bookings[4]), number(bookings[5]),
                        number(bookings[6])),
                new AdminDashboardStatsResponse.PaymentStats(
                        number(payments[0]), number(payments[1]), number(payments[2]),
                        number(payments[3]), number(payments[4]), number(payments[5]),
                        number(payments[6]), revenue)
        );
    }

    private long number(Object value) {
        return ((Number) value).longValue();
    }
}
