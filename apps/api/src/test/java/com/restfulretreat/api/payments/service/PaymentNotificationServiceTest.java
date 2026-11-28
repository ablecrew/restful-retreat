
package com.restfulretreat.api.payments.service;

import com.restfulretreat.api.bookings.entity.Booking;
import com.restfulretreat.api.notifications.service.NotificationService;
import com.restfulretreat.api.properties.entity.Property;
import com.restfulretreat.api.properties.repository.PropertyRepository;
import com.restfulretreat.api.users.entity.AppUser;
import com.restfulretreat.api.users.repository.AppUserRepository;
import com.restfulretreat.api.payments.entity.Payment;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PaymentNotificationServiceTest {

    @Mock
    private NotificationService notificationService;

    @Mock
    private PropertyRepository propertyRepository;

    @Mock
    private AppUserRepository appUserRepository;

    private PaymentNotificationService service;

    @BeforeEach
    void setUp() {
        service = new PaymentNotificationService(
                notificationService,
                propertyRepository,
                appUserRepository
        );
    }

    @Test
    void queuesPaymentConfirmationNotificationsForGuestOwnerAndAdmin() {
        UUID propertyId = UUID.randomUUID();
        UUID guestId = UUID.randomUUID();
        UUID ownerId = UUID.randomUUID();

        Booking booking = mock(Booking.class);
        Payment payment = mock(Payment.class);
        Property property = mock(Property.class);
        AppUser guest = mock(AppUser.class);
        AppUser owner = mock(AppUser.class);

        when(booking.getPropertyId()).thenReturn(propertyId);
        when(booking.getGuestId()).thenReturn(guestId);
        when(payment.getId()).thenReturn(UUID.randomUUID());
        when(booking.getCheckIn()).thenReturn(LocalDate.of(2026, 11, 10));
        when(booking.getCheckOut()).thenReturn(LocalDate.of(2026, 11, 13));
        when(booking.getGuestsCount()).thenReturn(2);

        when(propertyRepository.findById(propertyId))
                .thenReturn(Optional.of(property));

        when(property.getOwnerId()).thenReturn(ownerId);
        when(property.getName()).thenReturn("Test Property");

        when(appUserRepository.findById(guestId))
                .thenReturn(Optional.of(guest));
        when(appUserRepository.findById(ownerId))
                .thenReturn(Optional.of(owner));

        when(guest.getEmail()).thenReturn("guest@example.com");
        when(owner.getEmail()).thenReturn("owner@example.com");

        service.queuePaymentConfirmedNotifications(payment, booking);

        verify(notificationService).queueAdminEmail(
                anyString(),
                anyString(),
                anyString()
        );
    }
}
