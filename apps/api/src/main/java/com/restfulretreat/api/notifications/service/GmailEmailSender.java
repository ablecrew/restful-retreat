
package com.restfulretreat.api.notifications.service;

import com.restfulretreat.api.notifications.entity.NotificationDelivery;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class GmailEmailSender {

    private final JavaMailSender mailSender;
    private final String fromAddress;

    public GmailEmailSender(
            JavaMailSender mailSender,
            @Value("${notifications.email.from:}") String fromAddress
    ) {
        this.mailSender = mailSender;
        this.fromAddress = fromAddress;
    }

    public void send(NotificationDelivery delivery) {
        if (delivery == null) {
            throw new IllegalArgumentException(
                    "Notification delivery cannot be null."
            );
        }

        send(delivery, delivery.getMessage());
    }

    public void send(
            NotificationDelivery delivery,
            String emailBody
    ) {
        if (delivery == null) {
            throw new IllegalArgumentException(
                    "Notification delivery cannot be null."
            );
        }

        if (!"EMAIL".equals(delivery.getChannel())) {
            throw new IllegalArgumentException(
                    "GmailEmailSender only supports EMAIL deliveries."
            );
        }

        if (fromAddress == null || fromAddress.isBlank()) {
            throw new IllegalStateException(
                    "Notification sender email is not configured."
            );
        }

        if (delivery.getDestination() == null
                || delivery.getDestination().isBlank()) {
            throw new IllegalArgumentException(
                    "Email recipient address is missing."
            );
        }

        if (emailBody == null || emailBody.isBlank()) {
            throw new IllegalArgumentException(
                    "Email body cannot be empty."
            );
        }

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(fromAddress);
        message.setTo(delivery.getDestination());
        message.setSubject(
                delivery.getSubject() == null
                        || delivery.getSubject().isBlank()
                        ? "Restful Retreat notification"
                        : delivery.getSubject()
        );
        message.setText(emailBody);

        try {
            mailSender.send(message);
        } catch (MailException exception) {
            throw new IllegalStateException(
                    "Gmail email delivery failed: "
                            + exception.getMessage(),
                    exception
            );
        }
    }
}
