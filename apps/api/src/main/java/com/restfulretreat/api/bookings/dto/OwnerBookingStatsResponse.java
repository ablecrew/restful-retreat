package com.restfulretreat.api.bookings.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

public record OwnerBookingStatsResponse(
        OffsetDateTime generatedAt,
        long totalProperties,
        BookingCounts bookings,
        List<RevenueByCurrency> revenueByCurrency
) {
    public record BookingCounts(
            long total,
            long pending,
            long confirmed,
            long completed,
            long cancelled,
            long rejected,
            long expired
    ) {}

    /** Amounts remain grouped by currency; unlike currencies are never added together. */
    public record RevenueByCurrency(
            String currency,
            BigDecimal grossPayments,
            BigDecimal refundedPayments,
            BigDecimal netRevenue,
            BigDecimal pendingPayments
    ) {}
}
