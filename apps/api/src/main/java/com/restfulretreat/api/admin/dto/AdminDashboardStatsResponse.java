package com.restfulretreat.api.admin.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

public record AdminDashboardStatsResponse(
        OffsetDateTime generatedAt,
        UserStats users,
        PropertyStats properties,
        BookingStats bookings,
        PaymentStats payments
) {
    public record UserStats(
            long total,
            long active,
            long inactive,
            long emailVerified,
            long emailUnverified,
            long owners,
            long administrators
    ) {}

    public record PropertyStats(
            long total,
            long draft,
            long published,
            long suspended,
            long archived
    ) {}

    public record BookingStats(
            long total,
            long pending,
            long confirmed,
            long completed,
            long cancelled,
            long rejected,
            long expired
    ) {}

    public record PaymentStats(
            long total,
            long pending,
            long processing,
            long successful,
            long failed,
            long cancelled,
            long refunded,
            List<RevenueByCurrency> successfulRevenueByCurrency
    ) {}

    public record RevenueByCurrency(String currency, BigDecimal amount) {}
}
