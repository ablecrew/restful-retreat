package com.restfulretreat.api.bookings.service;

import com.restfulretreat.api.bookings.dto.OwnerBookingDetailResponse;
import com.restfulretreat.api.bookings.dto.OwnerBookingPaymentResponse;
import com.restfulretreat.api.bookings.dto.OwnerBookingResponse;
import com.restfulretreat.api.bookings.dto.OwnerBookingStatsResponse;
import com.restfulretreat.api.bookings.entity.Booking;
import com.restfulretreat.api.bookings.repository.BookingRepository;
import com.restfulretreat.api.payments.entity.Payment;
import com.restfulretreat.api.payments.repository.PaymentRepository;
import com.restfulretreat.api.properties.entity.Property;
import com.restfulretreat.api.properties.repository.PropertyRepository;
import com.restfulretreat.api.rooms.entity.Room;
import com.restfulretreat.api.rooms.repository.RoomRepository;
import com.restfulretreat.api.users.entity.AppUser;
import com.restfulretreat.api.users.repository.AppUserRepository;
import jakarta.persistence.EntityManager;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class OwnerBookingService {

    private static final Set<String> BOOKING_STATUSES = Set.of(
            "PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "REJECTED", "EXPIRED"
    );

    private final BookingRepository bookingRepository;
    private final PropertyRepository propertyRepository;
    private final AppUserRepository appUserRepository;
    private final RoomRepository roomRepository;
    private final PaymentRepository paymentRepository;
    private final EntityManager entityManager;

    public OwnerBookingService(
            BookingRepository bookingRepository,
            PropertyRepository propertyRepository,
            AppUserRepository appUserRepository,
            RoomRepository roomRepository,
            PaymentRepository paymentRepository,
            EntityManager entityManager
    ) {
        this.bookingRepository = bookingRepository;
        this.propertyRepository = propertyRepository;
        this.appUserRepository = appUserRepository;
        this.roomRepository = roomRepository;
        this.paymentRepository = paymentRepository;
        this.entityManager = entityManager;
    }

    public Page<OwnerBookingResponse> getBookings(
            String authenticatedEmail,
            UUID propertyId,
            String requestedStatus,
            LocalDate from,
            LocalDate to,
            int page,
            int size
    ) {
        if (page < 0 || size < 1 || size > 100) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "page must be >= 0 and size must be between 1 and 100"
            );
        }

        if (from != null && to != null && from.isAfter(to)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "from must be on or before to"
            );
        }

        AppUser owner = findOwner(authenticatedEmail);
        String status = normalizeStatus(requestedStatus);

        if (propertyId != null
                && propertyRepository.findByIdAndOwnerId(propertyId, owner.getId()).isEmpty()) {
            // Do not disclose whether a property belonging to another owner exists.
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Property not found");
        }

        Page<Booking> bookings = bookingRepository.findOwnerBookings(
                owner.getId(),
                propertyId,
                status,
                from,
                to,
                PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"))
        );

        return bookings.map(this::toBookingResponse);
    }

    public OwnerBookingDetailResponse getBooking(
            String authenticatedEmail,
            UUID bookingId
    ) {
        if (bookingId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Booking ID is required");
        }

        AppUser owner = findOwner(authenticatedEmail);
        Booking booking = bookingRepository.findOwnerBookingById(bookingId, owner.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Booking not found"
                ));

        OwnerBookingResponse summary = toBookingResponse(booking);
        Room room = booking.getRoomId() == null
                ? null
                : roomRepository.findById(booking.getRoomId()).orElse(null);

        List<OwnerBookingPaymentResponse> payments = paymentRepository
                .findAllByBookingIdOrderByCreatedAtDesc(booking.getId())
                .stream()
                .map(this::toPaymentResponse)
                .toList();

        return new OwnerBookingDetailResponse(
                summary,
                booking.getNightlyRate(),
                booking.getSpecialRequests(),
                booking.getCancellationReason(),
                booking.getConfirmedAt(),
                booking.getCancelledAt(),
                room == null ? null : new OwnerBookingDetailResponse.RoomSummary(
                        room.getId(), room.getName(), room.getRoomType()),
                payments
        );
    }

    public OwnerBookingStatsResponse getStats(String authenticatedEmail) {
        AppUser owner = findOwner(authenticatedEmail);

        Number propertyCount = (Number) entityManager.createNativeQuery("""
                SELECT COUNT(*)
                FROM properties
                WHERE owner_id = :ownerId
                """)
                .setParameter("ownerId", owner.getId())
                .getSingleResult();

        Object[] bookingCounts = (Object[]) entityManager.createNativeQuery("""
                SELECT
                    COUNT(*),
                    COUNT(*) FILTER (WHERE b.status = 'PENDING'),
                    COUNT(*) FILTER (WHERE b.status = 'CONFIRMED'),
                    COUNT(*) FILTER (WHERE b.status = 'COMPLETED'),
                    COUNT(*) FILTER (WHERE b.status = 'CANCELLED'),
                    COUNT(*) FILTER (WHERE b.status = 'REJECTED'),
                    COUNT(*) FILTER (WHERE b.status = 'EXPIRED')
                FROM bookings b
                JOIN properties p ON p.id = b.property_id
                WHERE p.owner_id = :ownerId
                """)
                .setParameter("ownerId", owner.getId())
                .getSingleResult();

        @SuppressWarnings("unchecked")
        List<Object[]> revenueRows = entityManager.createNativeQuery("""
                SELECT
                    pay.currency,
                    COALESCE(SUM(pay.amount) FILTER (WHERE pay.status IN ('SUCCESS', 'REFUNDED')), 0),
                    COALESCE(SUM(pay.amount) FILTER (WHERE pay.status = 'REFUNDED'), 0),
                    COALESCE(SUM(pay.amount) FILTER (WHERE pay.status IN ('PENDING', 'PROCESSING')), 0)
                FROM payments pay
                JOIN bookings b ON b.id = pay.booking_id
                JOIN properties p ON p.id = b.property_id
                WHERE p.owner_id = :ownerId
                GROUP BY pay.currency
                ORDER BY pay.currency
                """)
                .setParameter("ownerId", owner.getId())
                .getResultList();

        List<OwnerBookingStatsResponse.RevenueByCurrency> revenue = revenueRows.stream()
                .map(row -> {
                    String currency = row[0].toString().trim();
                    BigDecimal gross = decimal(row[1]);
                    BigDecimal refunded = decimal(row[2]);
                    BigDecimal pending = decimal(row[3]);
                    return new OwnerBookingStatsResponse.RevenueByCurrency(
                            currency,
                            gross,
                            refunded,
                            gross.subtract(refunded),
                            pending
                    );
                })
                .toList();

        return new OwnerBookingStatsResponse(
                OffsetDateTime.now(),
                propertyCount.longValue(),
                new OwnerBookingStatsResponse.BookingCounts(
                        number(bookingCounts[0]),
                        number(bookingCounts[1]),
                        number(bookingCounts[2]),
                        number(bookingCounts[3]),
                        number(bookingCounts[4]),
                        number(bookingCounts[5]),
                        number(bookingCounts[6])
                ),
                revenue
        );
    }

    private OwnerBookingResponse toBookingResponse(Booking booking) {
        Property property = propertyRepository.findById(booking.getPropertyId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Property not found"));
        AppUser guest = appUserRepository.findById(booking.getGuestId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Guest not found"));

        return new OwnerBookingResponse(
                booking.getId(),
                booking.getBookingReference(),
                booking.getStatus(),
                booking.getBookingScope(),
                booking.getCheckIn(),
                booking.getCheckOut(),
                booking.getGuestsCount(),
                booking.getTotalAmount(),
                normalizeCurrency(booking.getCurrency()),
                booking.getCreatedAt(),
                new OwnerBookingResponse.PropertySummary(
                        property.getId(), property.getName(), property.getCity(), property.getCountry()),
                new OwnerBookingResponse.GuestSummary(
                        guest.getId(), guest.getFirstName(), guest.getLastName(),
                        guest.getEmail(), guest.getPhoneNumber())
        );
    }

    private OwnerBookingPaymentResponse toPaymentResponse(Payment payment) {
        return new OwnerBookingPaymentResponse(
                payment.getId(),
                payment.getProvider(),
                payment.getStatus(),
                payment.getAmount(),
                normalizeCurrency(payment.getCurrency()),
                payment.getPaymentMethod(),
                payment.getTransactionReference(),
                payment.getInitiatedAt(),
                payment.getCompletedAt(),
                payment.getCreatedAt()
        );
    }

    private AppUser findOwner(String authenticatedEmail) {
        if (authenticatedEmail == null || authenticatedEmail.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication is required");
        }

        return appUserRepository.findByEmail(authenticatedEmail.trim().toLowerCase(Locale.ROOT))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Authenticated owner was not found"
                ));
    }

    private String normalizeStatus(String requestedStatus) {
        if (requestedStatus == null || requestedStatus.isBlank()) {
            return null;
        }

        String status = requestedStatus.trim().toUpperCase(Locale.ROOT);
        if (!BOOKING_STATUSES.contains(status)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Unsupported booking status"
            );
        }
        return status;
    }

    private String normalizeCurrency(String currency) {
        return currency == null ? null : currency.trim().toUpperCase(Locale.ROOT);
    }

    private long number(Object value) {
        return ((Number) value).longValue();
    }

    private BigDecimal decimal(Object value) {
        if (value instanceof BigDecimal amount) {
            return amount;
        }
        return value == null ? BigDecimal.ZERO : new BigDecimal(value.toString());
    }
}
