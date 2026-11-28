
package com.restfulretreat.api.payments.service;

import com.restfulretreat.api.bookings.entity.Booking;
import com.restfulretreat.api.notifications.service.NotificationService;
import com.restfulretreat.api.payments.entity.Payment;
import com.restfulretreat.api.properties.entity.Property;
import com.restfulretreat.api.properties.repository.PropertyRepository;
import com.restfulretreat.api.users.entity.AppUser;
import com.restfulretreat.api.users.repository.AppUserRepository;
import org.springframework.stereotype.Service;

import java.time.format.DateTimeFormatter;

@Service
public class PaymentNotificationService {

    private final NotificationService notifications;
    private final PropertyRepository properties;
    private final AppUserRepository users;

    public PaymentNotificationService(
            NotificationService notifications,
            PropertyRepository properties,
            AppUserRepository users
    ) {
        this.notifications = notifications;
        this.properties = properties;
        this.users = users;
    }

    public void queuePaymentConfirmedNotifications(Payment payment, Booking booking) {
        Property property = properties.findById(booking.getPropertyId())
                .orElseThrow(() -> new IllegalStateException("Property not found"));

        AppUser guest = users.findById(booking.getGuestId())
                .orElseThrow(() -> new IllegalStateException("Booking guest not found"));

        AppUser owner = users.findById(property.getOwnerId())
                .orElseThrow(() -> new IllegalStateException("Property owner not found"));

        String eventKey = "payment-success:" + payment.getId();

        String amount = payment.getCurrency() + " " + payment.getAmount();
        String paymentReference = payment.getTransactionReference() == null
                ? "Not provided"
                : payment.getTransactionReference();

        String bookingDetails = """
                Booking reference: %s
                Property: %s
                Booking scope: %s
                Check-in: %s
                Check-out: %s
                Guests: %s
                Amount paid: %s
                Payment provider: %s
                Payment method: %s
                Transaction reference: %s
                Booking status: CONFIRMED
                """.formatted(
                booking.getBookingReference(),
                property.getName(),
                booking.getBookingScope(),
                booking.getCheckIn().format(DateTimeFormatter.ISO_LOCAL_DATE),
                booking.getCheckOut().format(DateTimeFormatter.ISO_LOCAL_DATE),
                booking.getGuestsCount(),
                amount,
                payment.getProvider(),
                payment.getPaymentMethod(),
                paymentReference
        );

        String subject = "Payment confirmed – Restful Retreat booking "
                + booking.getBookingReference();

        String guestMessage = """
                Hello %s,

                Your payment has been received successfully and your Restful Retreat booking is now confirmed.

                %s

                Thank you for choosing Restful Retreat.
                """.formatted(
                guest.getFirstName(),
                bookingDetails
        );

        String ownerMessage = """
                Hello %s,

                A guest has successfully paid for a booking at your property.

                %s

                Please prepare for the guest's arrival.
                """.formatted(
                owner.getFirstName(),
                bookingDetails
        );

        if (guest.getEmail() != null && !guest.getEmail().isBlank()) {
            notifications.queueDelivery(
                    eventKey,
                    "GUEST",
                    guest.getId(),
                    "EMAIL",
                    guest.getEmail(),
                    subject,
                    guestMessage
            );
        }

        if (owner.getEmail() != null && !owner.getEmail().isBlank()) {
            notifications.queueDelivery(
                    eventKey,
                    "OWNER",
                    owner.getId(),
                    "EMAIL",
                    owner.getEmail(),
                    subject,
                    ownerMessage
            );
        }

        String adminMessage = """
                A booking payment was successfully received and the booking was confirmed.

                %s
                Guest: %s %s
                Guest email: %s
                Property owner: %s %s
                Owner email: %s
                """.formatted(
                bookingDetails,
                guest.getFirstName(),
                guest.getLastName(),
                guest.getEmail(),
                owner.getFirstName(),
                owner.getLastName(),
                owner.getEmail()
        );

        notifications.queueAdminEmail(
                eventKey,
                "Booking payment received – " + booking.getBookingReference(),
                adminMessage
        );
    }
}
