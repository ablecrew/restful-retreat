package com.restfulretreat.api.bookings.repository;

import com.restfulretreat.api.bookings.entity.Booking;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BookingRepository extends JpaRepository<Booking, UUID> {

    List<Booking> findByGuestIdOrderByCreatedAtDesc(UUID guestId);

    @Query("""
        SELECT b
        FROM Booking b
        WHERE b.propertyId = :propertyId
          AND b.status IN ('PENDING', 'CONFIRMED')
          AND b.checkIn < :checkOut
          AND b.checkOut > :checkIn
        """)
    List<Booking> findActiveOverlappingPropertyBookings(
            @Param("propertyId") UUID propertyId,
            @Param("checkIn") LocalDate checkIn,
            @Param("checkOut") LocalDate checkOut
    );

    @Query("""
        SELECT b
        FROM Booking b
        WHERE b.propertyId = :propertyId
          AND b.roomId = :roomId
          AND b.status IN ('PENDING', 'CONFIRMED')
          AND b.checkIn < :checkOut
          AND b.checkOut > :checkIn
        """)
    List<Booking> findActiveOverlappingRoomBookings(
            @Param("propertyId") UUID propertyId,
            @Param("roomId") UUID roomId,
            @Param("checkIn") LocalDate checkIn,
            @Param("checkOut") LocalDate checkOut
    );

    @Query("""
        SELECT b
        FROM Booking b
        WHERE b.propertyId = :propertyId
          AND b.bookingScope = 'WHOLE_PROPERTY'
          AND b.status IN ('PENDING', 'CONFIRMED')
          AND b.checkIn < :checkOut
          AND b.checkOut > :checkIn
        """)
    List<Booking> findActiveOverlappingWholePropertyBookings(
            @Param("propertyId") UUID propertyId,
            @Param("checkIn") LocalDate checkIn,
            @Param("checkOut") LocalDate checkOut
    );

    @Query("""
        SELECT b
        FROM Booking b
        WHERE b.guestId = :guestId
          AND b.id = :bookingId
        """)
    Optional<Booking> findByIdAndGuestId(
            @Param("bookingId") UUID bookingId,
            @Param("guestId") UUID guestId
    );

    @Query(value = """
        SELECT b
        FROM Booking b, Property p
        WHERE p.id = b.propertyId
          AND p.ownerId = :ownerId
          AND (:propertyId IS NULL OR b.propertyId = :propertyId)
          AND (:status IS NULL OR b.status = :status)
          AND (CAST(:fromDate AS date) IS NULL OR b.checkIn >= :fromDate)
          AND (CAST(:toDate AS date) IS NULL OR b.checkIn <= :toDate)
        """,
            countQuery = """
        SELECT COUNT(b)
        FROM Booking b, Property p
        WHERE p.id = b.propertyId
          AND p.ownerId = :ownerId
          AND (:propertyId IS NULL OR b.propertyId = :propertyId)
          AND (:status IS NULL OR b.status = :status)
          AND (:fromDate IS NULL OR b.checkIn >= :fromDate)
          AND (:toDate IS NULL OR b.checkIn <= :toDate)
        """)
    Page<Booking> findOwnerBookings(
            @Param("ownerId") UUID ownerId,
            @Param("propertyId") UUID propertyId,
            @Param("status") String status,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate,
            Pageable pageable
    );

    @Query("""
        SELECT b
        FROM Booking b, Property p
        WHERE p.id = b.propertyId
          AND p.ownerId = :ownerId
          AND b.id = :bookingId
        """)
    Optional<Booking> findOwnerBookingById(
            @Param("bookingId") UUID bookingId,
            @Param("ownerId") UUID ownerId
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT b FROM Booking b WHERE b.id = :bookingId")
    Optional<Booking> findByIdForUpdate(@Param("bookingId") UUID bookingId);
}
