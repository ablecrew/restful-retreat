
package com.restfulretreat.api.notifications.service;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.time.Instant;

@Component
@ConditionalOnProperty(
        name = "notifications.test-email.enabled",
        havingValue = "true"
)
public class NotificationEmailTestRunner implements ApplicationRunner {

    private final NotificationService notificationService;

    public NotificationEmailTestRunner(
            NotificationService notificationService
    ) {
        this.notificationService = notificationService;
    }

    @Override
    public void run(ApplicationArguments args) {
        String eventKey = "gmail-smtp-test-" + Instant.now().toEpochMilli();

        notificationService.queueAdminEmail(
                eventKey,
                "Restful Retreat - Gmail SMTP test",
                """
                Hello,

                This is a test email from Restful Retreat.

                It confirms that the notification outbox and Gmail SMTP
                delivery integration are working.

                No booking or payment was created.

                Restful Retreat
                """
        );

        System.out.println(
                "Queued Gmail SMTP test notification: " + eventKey
        );
    }
}
