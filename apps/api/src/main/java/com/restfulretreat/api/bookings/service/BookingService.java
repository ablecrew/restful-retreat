
package com.restfulretreat.api.bookings.service;

import com.restfulretreat.api.bookings.dto.AvailabilityResponse;
import com.restfulretreat.api.bookings.dto.BookingResponse;
import com.restfulretreat.api.bookings.dto.CancelBookingRequest;
import com.restfulretreat.api.bookings.dto.CreateBookingRequest;
import com.restfulretreat.api.bookings.entity.Booking;
import com.restfulretreat.api.bookings.repository.BookingRepository;
import com.restfulretreat.api.notifications.service.NotificationService;
import com.restfulretreat.api.properties.entity.Property;
import com.restfulretreat.api.properties.repository.PropertyRepository;
import com.restfulretreat.api.rooms.entity.Room;
import com.restfulretreat.api.rooms.repository.RoomRepository;
import com.restfulretreat.api.users.entity.AppUser;
import com.restfulretreat.api.users.repository.AppUserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class BookingService {

    private static final String BOOKING_SCOPE_ROOM = "ROOM";
    private static final String BOOKING_SCOPE_WHOLE_PROPERTY = "WHOLE_PROPERTY";

    private static final String STATUS_PENDING = "PENDING";
    private static final String STATUS_CONFIRMED = "CONFIRMED";
    private static final String STATUS_PUBLISHED = "PUBLISHED";
    private static final String STATUS_ACTIVE = "ACTIVE";

    private final BookingRepository bookingRepository;
    private final PropertyRepository propertyRepository;
    private final RoomRepository roomRepository;
    private final AppUserRepository appUserRepository;
    private final JdbcTemplate jdbcTemplate;
    private final NotificationService notificationService;

    public BookingService(
            BookingRepository bookingRepository,
            PropertyRepository propertyRepository,
            RoomRepository roomRepository,
            AppUserRepository appUserRepository,
            JdbcTemplate jdbcTemplate,
            NotificationService notificationService
    ) {
        this.bookingRepository = bookingRepository;
        this.propertyRepository = propertyRepository;
        this.roomRepository = roomRepository;
        this.appUserRepository = appUserRepository;
        this.jdbcTemplate = jdbcTemplate;
        this.notificationService = notificationService;
    }

    @Transactional
    public BookingResponse createBooking(
            String authenticatedEmail,
            CreateBookingRequest request
    ) {
        validateRequest(request);

        String bookingScope = request.bookingScope()
                .trim()
                .toUpperCase(Locale.ROOT);

        AppUser guest = findGuest(authenticatedEmail);

        if (!guest.isEmailVerified()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Please verify your email address before making a booking"
            );
        }

        /*
         * Lock the property row before checking availability.
         * Concurrent booking attempts for this property must wait for
         * the current transaction to complete before checking conflicts.
         */
        List<UUID> lockedPropertyIds = jdbcTemplate.query(
                "SELECT id FROM properties WHERE id = ? FOR UPDATE",
                (rs, rowNum) -> rs.getObject("id", UUID.class),
                request.propertyId()
        );

        if (lockedPropertyIds.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Property not found"
            );
        }

        Property property = propertyRepository.findById(request.propertyId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Property not found"
                ));

        if (!STATUS_PUBLISHED.equals(property.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This property is not available for booking"
            );
        }

        long nights = ChronoUnit.DAYS.between(
                request.checkIn(),
                request.checkOut()
        );

        BigDecimal nightlyRate;
        String currency;
        UUID roomId = request.roomId();

        if (BOOKING_SCOPE_WHOLE_PROPERTY.equals(bookingScope)) {

            if (roomId != null) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "A whole-property booking must not specify a room"
                );
            }

            if (property.getMaxGuests() == null
                    || request.guestsCount() > property.getMaxGuests()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Guest count exceeds the property's maximum capacity"
                );
            }

            nightlyRate = property.getWholePropertyPricePerNight();

            if (nightlyRate == null) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Whole-property booking is not configured for this property"
                );
            }

            currency = normalizeCurrency(property.getCurrency());

            List<Booking> overlappingBookings =
                    bookingRepository.findActiveOverlappingPropertyBookings(
                            property.getId(),
                            request.checkIn(),
                            request.checkOut()
                    );

            if (!overlappingBookings.isEmpty()) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "The property is already booked for the selected dates"
                );
            }

        } else {

            if (roomId == null) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "A room must be specified for a room booking"
                );
            }

            Room room = roomRepository.findByIdAndPropertyId(
                            roomId,
                            property.getId()
                    )
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND,
                            "Room not found for this property"
                    ));

            if (!STATUS_ACTIVE.equals(room.getStatus())) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "This room is not available for booking"
                );
            }

            if (room.getCapacity() == null
                    || request.guestsCount() > room.getCapacity()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Guest count exceeds the room's capacity"
                );
            }

            if (room.getQuantity() == null || room.getQuantity() < 1) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "This room has no bookable units configured"
                );
            }

            nightlyRate = room.getPricePerNight();

            if (nightlyRate == null) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "This room has no nightly rate configured"
                );
            }

            currency = normalizeCurrency(room.getCurrency());

            String propertyCurrency = normalizeCurrency(
                    property.getCurrency()
            );

            if (!currency.equals(propertyCurrency)) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Room currency must match the property's currency"
                );
            }

            List<Booking> overlappingWholePropertyBookings =
                    bookingRepository.findActiveOverlappingWholePropertyBookings(
                            property.getId(),
                            request.checkIn(),
                            request.checkOut()
                    );

            if (!overlappingWholePropertyBookings.isEmpty()) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "The entire property is booked for the selected dates"
                );
            }

            List<Booking> overlappingRoomBookings =
                    bookingRepository.findActiveOverlappingRoomBookings(
                            property.getId(),
                            room.getId(),
                            request.checkIn(),
                            request.checkOut()
                    );

            if (overlappingRoomBookings.size() >= room.getQuantity()) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "No units of this room type are available for the selected dates"
                );
            }
        }

        if (nightlyRate.signum() < 0) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "The configured nightly rate is invalid"
            );
        }

        BigDecimal totalAmount = nightlyRate.multiply(
                BigDecimal.valueOf(nights)
        );

        Booking booking = new Booking();

        booking.setBookingReference(generateBookingReference());
        booking.setGuestId(guest.getId());
        booking.setPropertyId(property.getId());
        booking.setRoomId(roomId);
        booking.setBookingScope(bookingScope);
        booking.setStatus(STATUS_PENDING);
        booking.setCheckIn(request.checkIn());
        booking.setCheckOut(request.checkOut());
        booking.setGuestsCount(request.guestsCount());
        booking.setNightlyRate(nightlyRate);
        booking.setTotalAmount(totalAmount);
        booking.setCurrency(currency);
        booking.setSpecialRequests(request.specialRequests());

        Booking savedBooking = bookingRepository.save(booking);

        queueBookingCreatedNotifications(
                savedBooking,
                guest,
                property
        );

        return toResponse(savedBooking);
    }

    public List<BookingResponse> getMyBookings(String authenticatedEmail) {
        AppUser guest = findGuest(authenticatedEmail);

        return bookingRepository
                .findByGuestIdOrderByCreatedAtDesc(guest.getId())
                .stream()
                .map(this::toResponse)
                .toList();
    }

    public BookingResponse getMyBooking(
            String authenticatedEmail,
            UUID bookingId
    ) {
        if (bookingId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Booking ID is required"
            );
        }

        AppUser guest = findGuest(authenticatedEmail);

        Booking booking = bookingRepository
                .findByIdAndGuestId(bookingId, guest.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Booking not found"
                ));

        return toResponse(booking);
    }

    @Transactional
    public BookingResponse cancelBooking(
            String authenticatedEmail,
            UUID bookingId,
            CancelBookingRequest request
    ) {
        if (bookingId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Booking ID is required"
            );
        }

        AppUser guest = findGuest(authenticatedEmail);

        /*
         * Find the property belonging to this guest's booking.
         * Do not lock the booking first: all booking operations must lock
         * the property before the booking to maintain a consistent order.
         */
        List<UUID> propertyIds = jdbcTemplate.query(
                """
                SELECT property_id
                FROM bookings
                WHERE id = ? AND guest_id = ?
                """,
                (rs, rowNum) -> rs.getObject("property_id", UUID.class),
                bookingId,
                guest.getId()
        );

        if (propertyIds.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Booking not found"
            );
        }

        UUID propertyId = propertyIds.get(0);

        /*
         * Acquire the same property-row lock used by createBooking().
         * Booking creation and cancellation for this property now serialize.
         */
        List<UUID> lockedPropertyIds = jdbcTemplate.query(
                "SELECT id FROM properties WHERE id = ? FOR UPDATE",
                (rs, rowNum) -> rs.getObject("id", UUID.class),
                propertyId
        );

        if (lockedPropertyIds.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Property not found"
            );
        }

        /*
         * Lock the booking row after the property lock.
         * This also protects against simultaneous cancellation requests.
         */
        List<UUID> lockedBookingIds = jdbcTemplate.query(
                """
                SELECT id
                FROM bookings
                WHERE id = ? AND guest_id = ?
                FOR UPDATE
                """,
                (rs, rowNum) -> rs.getObject("id", UUID.class),
                bookingId,
                guest.getId()
        );

        if (lockedBookingIds.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Booking not found"
            );
        }

        Booking booking = bookingRepository
                .findByIdAndGuestId(bookingId, guest.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Booking not found"
                ));

        if (!STATUS_PENDING.equals(booking.getStatus())
                && !STATUS_CONFIRMED.equals(booking.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Only pending or confirmed bookings can be cancelled"
            );
        }

        String cancellationReason = request == null
                ? null
                : request.cancellationReason();

        if (cancellationReason != null) {
            cancellationReason = cancellationReason.trim();

            if (cancellationReason.isEmpty()) {
                cancellationReason = null;
            }
        }

        booking.setStatus("CANCELLED");
        booking.setCancelledAt(OffsetDateTime.now());
        booking.setCancellationReason(cancellationReason);

        Booking savedBooking = bookingRepository.save(booking);

        Property property = propertyRepository.findById(savedBooking.getPropertyId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Property not found"
                ));

        AppUser owner = appUserRepository.findById(property.getOwnerId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Property owner not found"
                ));

        queueBookingCancelledNotifications(
                savedBooking,
                guest,
                owner,
                property
        );

        return toResponse(savedBooking);
    }

    public List<AvailabilityResponse> getAvailability(
            UUID propertyId,
            LocalDate checkIn,
            LocalDate checkOut,
            Integer guestsCount,
            String requestedScope,
            UUID roomId
    ) {
        if (propertyId == null
                || checkIn == null
                || checkOut == null
                || guestsCount == null
                || guestsCount < 1
                || requestedScope == null
                || requestedScope.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Property, dates, guest count, and booking scope are required"
            );
        }

        if (checkIn.isBefore(LocalDate.now())
                || !checkOut.isAfter(checkIn)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Check-in must not be in the past and check-out must be after check-in"
            );
        }

        String scope = requestedScope.trim().toUpperCase(Locale.ROOT);

        if (!BOOKING_SCOPE_ROOM.equals(scope)
                && !BOOKING_SCOPE_WHOLE_PROPERTY.equals(scope)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Booking scope must be ROOM or WHOLE_PROPERTY"
            );
        }

        if (BOOKING_SCOPE_WHOLE_PROPERTY.equals(scope) && roomId != null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A whole-property search must not specify a room"
            );
        }

        Property property = propertyRepository.findById(propertyId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Property not found"
                ));

        if (!STATUS_PUBLISHED.equals(property.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This property is not available for booking"
            );
        }

        if (BOOKING_SCOPE_WHOLE_PROPERTY.equals(scope)) {
            BigDecimal rate = property.getWholePropertyPricePerNight();
            String currency = normalizeCurrency(property.getCurrency());

            boolean available =
                    property.getMaxGuests() != null
                            && guestsCount <= property.getMaxGuests()
                            && rate != null
                            && rate.signum() >= 0
                            && bookingRepository
                            .findActiveOverlappingPropertyBookings(
                                    propertyId, checkIn, checkOut
                            )
                            .isEmpty();

            return List.of(new AvailabilityResponse(
                    propertyId,
                    null,
                    null,
                    scope,
                    checkIn,
                    checkOut,
                    guestsCount,
                    available,
                    available ? 1 : 0,
                    rate,
                    currency
            ));
        }

        List<Room> rooms;

        if (roomId != null) {
            Room selectedRoom = roomRepository
                    .findByIdAndPropertyId(roomId, propertyId)
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND,
                            "Room not found for this property"
                    ));

            rooms = List.of(selectedRoom);
        } else {
            rooms = roomRepository.findByPropertyIdAndStatus(
                    propertyId,
                    STATUS_ACTIVE
            );
        }

        boolean wholePropertyBooked =
                !bookingRepository.findActiveOverlappingWholePropertyBookings(
                        propertyId, checkIn, checkOut
                ).isEmpty();

        String propertyCurrency = normalizeCurrency(property.getCurrency());

        return rooms.stream()
                .filter(room -> roomId != null
                        || (STATUS_ACTIVE.equals(room.getStatus())
                        && room.getCapacity() != null
                        && room.getCapacity() >= guestsCount))
                .map(room -> {
                    BigDecimal rate = room.getPricePerNight();
                    String roomCurrency = room.getCurrency() == null
                            ? ""
                            : room.getCurrency().trim().toUpperCase(Locale.ROOT);

                    int overlappingCount =
                            bookingRepository.findActiveOverlappingRoomBookings(
                                    propertyId,
                                    room.getId(),
                                    checkIn,
                                    checkOut
                            ).size();

                    int quantity = room.getQuantity() == null
                            ? 0
                            : room.getQuantity();

                    int availableUnits = Math.max(
                            0,
                            quantity - overlappingCount
                    );

                    boolean validRoom = STATUS_ACTIVE.equals(room.getStatus())
                            && room.getCapacity() != null
                            && room.getCapacity() >= guestsCount
                            && quantity > 0
                            && rate != null
                            && rate.signum() >= 0
                            && roomCurrency.equals(propertyCurrency);

                    boolean available = validRoom
                            && !wholePropertyBooked
                            && availableUnits > 0;

                    return new AvailabilityResponse(
                            propertyId,
                            room.getId(),
                            null,
                            scope,
                            checkIn,
                            checkOut,
                            guestsCount,
                            available,
                            available ? availableUnits : 0,
                            rate,
                            roomCurrency.isBlank() ? propertyCurrency : roomCurrency
                    );
                })
                .toList();
    }

    /*
     * Queues booking-request emails for the guest and property owner.
     */
    private void queueBookingCreatedNotifications(
            Booking booking,
            AppUser guest,
            Property property
    ) {
        AppUser owner = appUserRepository.findById(property.getOwnerId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Property owner not found"
                ));

        String guestName = guest.getFirstName() + " " + guest.getLastName();
        String ownerName = owner.getFirstName() + " " + owner.getLastName();

        String bookingDetails = """
                Booking reference: %s
                Property: %s
                Booking type: %s
                Check-in: %s
                Check-out: %s
                Guests: %d
                Total amount: %s %s
                Booking status: PENDING
                """.formatted(
                booking.getBookingReference(),
                property.getName(),
                booking.getBookingScope(),
                booking.getCheckIn(),
                booking.getCheckOut(),
                booking.getGuestsCount(),
                booking.getCurrency(),
                booking.getTotalAmount().toPlainString()
        );

        notificationService.queueDelivery(
                "booking-created:" + booking.getId(),
                "GUEST",
                guest.getId(),
                "EMAIL",
                guest.getEmail(),
                "Booking request received - " + booking.getBookingReference(),
                """
                Hello %s,

                Your booking request has been received successfully.

                %s

                Your booking is currently pending payment and confirmation.

                Thank you for choosing Restful Retreat.

                Restful Retreat
                """.formatted(guestName, bookingDetails)
        );

        notificationService.queueDelivery(
                "booking-created:" + booking.getId(),
                "OWNER",
                owner.getId(),
                "EMAIL",
                owner.getEmail(),
                "New booking request - " + booking.getBookingReference(),
                """
                Hello %s,

                You have received a new booking request for your property.

                Guest: %s
                Guest email: %s

                %s

                Please review the booking through your Restful Retreat owner account.

                Restful Retreat
                """.formatted(
                        ownerName,
                        guestName,
                        guest.getEmail(),
                        bookingDetails
                )
        );
    }

    /*
     * Queues cancellation emails for the guest and property owner.
     */
    private void queueBookingCancelledNotifications(
            Booking booking,
            AppUser guest,
            AppUser owner,
            Property property
    ) {
        String guestName = guest.getFirstName() + " " + guest.getLastName();
        String ownerName = owner.getFirstName() + " " + owner.getLastName();

        String cancellationDetails = """
                Booking reference: %s
                Property: %s
                Check-in: %s
                Check-out: %s
                Guests: %d
                Total amount: %s %s
                Cancellation reason: %s
                Status: CANCELLED
                """.formatted(
                booking.getBookingReference(),
                property.getName(),
                booking.getCheckIn(),
                booking.getCheckOut(),
                booking.getGuestsCount(),
                booking.getCurrency(),
                booking.getTotalAmount().toPlainString(),
                booking.getCancellationReason() == null
                        ? "Not provided"
                        : booking.getCancellationReason()
        );

        notificationService.queueDelivery(
                "booking-cancelled:" + booking.getId(),
                "GUEST",
                guest.getId(),
                "EMAIL",
                guest.getEmail(),
                "Booking cancelled - " + booking.getBookingReference(),
                """
                Hello %s,

                Your booking has been cancelled successfully.

                %s

                If you have questions about any payment refund, please contact our support team.

                Restful Retreat
                """.formatted(guestName, cancellationDetails)
        );

        notificationService.queueDelivery(
                "booking-cancelled:" + booking.getId(),
                "OWNER",
                owner.getId(),
                "EMAIL",
                owner.getEmail(),
                "Booking cancellation - " + booking.getBookingReference(),
                """
                Hello %s,

                A guest has cancelled a booking for your property.

                Guest: %s
                Guest email: %s

                %s

                The booking dates are now available for future booking requests,
                subject to your property's availability.

                Restful Retreat
                """.formatted(
                        ownerName,
                        guestName,
                        guest.getEmail(),
                        cancellationDetails
                )
        );
    }

    private void validateRequest(CreateBookingRequest request) {
        if (request == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Booking request is required"
            );
        }

        if (request.propertyId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Property ID is required"
            );
        }

        if (request.checkIn() == null || request.checkOut() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Check-in and check-out dates are required"
            );
        }

        if (!request.checkIn().isAfter(LocalDate.now().minusDays(1))) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Check-in must not be in the past"
            );
        }

        if (!request.checkOut().isAfter(request.checkIn())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Check-out must be after check-in"
            );
        }

        if (request.guestsCount() == null || request.guestsCount() < 1) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "At least one guest is required"
            );
        }

        if (request.bookingScope() == null
                || request.bookingScope().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Booking scope is required"
            );
        }

        String scope = request.bookingScope()
                .trim()
                .toUpperCase(Locale.ROOT);

        if (!BOOKING_SCOPE_ROOM.equals(scope)
                && !BOOKING_SCOPE_WHOLE_PROPERTY.equals(scope)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Booking scope must be ROOM or WHOLE_PROPERTY"
            );
        }

        if (request.specialRequests() != null
                && request.specialRequests().length() > 5000) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Special requests must not exceed 5000 characters"
            );
        }
    }

    private AppUser findGuest(String authenticatedEmail) {
        if (authenticatedEmail == null || authenticatedEmail.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication is required"
            );
        }

        String normalizedEmail = authenticatedEmail
                .trim()
                .toLowerCase(Locale.ROOT);

        return appUserRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Authenticated user was not found"
                ));
    }

    private BookingResponse toResponse(Booking booking) {
        return new BookingResponse(
                booking.getId(),
                booking.getBookingReference(),
                booking.getPropertyId(),
                booking.getRoomId(),
                booking.getBookingScope(),
                booking.getStatus(),
                booking.getCheckIn(),
                booking.getCheckOut(),
                booking.getGuestsCount(),
                booking.getNightlyRate(),
                booking.getTotalAmount(),
                normalizeCurrency(booking.getCurrency()),
                booking.getSpecialRequests(),
                booking.getCreatedAt()
        );
    }

    private String normalizeCurrency(String currency) {
        if (currency == null || currency.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Currency is not configured correctly"
            );
        }

        return currency.trim().toUpperCase(Locale.ROOT);
    }

    private String generateBookingReference() {
        return "RR" + UUID.randomUUID()
                .toString()
                .replace("-", "")
                .substring(0, 26)
                .toUpperCase(Locale.ROOT);
    }
}
