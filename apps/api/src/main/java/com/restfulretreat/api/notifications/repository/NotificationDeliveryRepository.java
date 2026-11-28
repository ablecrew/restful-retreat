
package com.restfulretreat.api.notifications.repository;

import com.restfulretreat.api.notifications.entity.NotificationDelivery;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public interface NotificationDeliveryRepository
        extends JpaRepository<NotificationDelivery, UUID> {

    boolean existsByEventKeyAndRecipientTypeAndChannelAndDestination(
            String eventKey,
            String recipientType,
            String channel,
            String destination
    );

    List<NotificationDelivery> findTop50ByStatusInAndNextAttemptAtLessThanEqualOrderByCreatedAtAsc(
            List<String> statuses,
            OffsetDateTime currentTime
    );

    @Modifying
    @Query("""
            UPDATE NotificationDelivery d
            SET d.status = 'PROCESSING',
                d.attempts = d.attempts + 1,
                d.processingStartedAt = :now
            WHERE d.id = :id
              AND d.status IN ('PENDING', 'FAILED')
              AND d.nextAttemptAt <= :now
              AND d.attempts < d.maxAttempts
            """)
    int claimDelivery(
            @Param("id") UUID id,
            @Param("now") OffsetDateTime now
    );

    @Modifying
    @Query("""
        UPDATE NotificationDelivery d
        SET d.status = 'FAILED',
            d.processingStartedAt = null,
            d.nextAttemptAt = :now,
            d.lastError = 'Worker lease expired; delivery requires retry.'
        WHERE d.status = 'PROCESSING'
          AND d.processingStartedAt < :cutoff
        """)
    int recoverAbandonedDeliveries(
            @Param("cutoff") OffsetDateTime cutoff,
            @Param("now") OffsetDateTime now
    );

    List<NotificationDelivery> findByRecipientUserIdOrderByCreatedAtDesc(
            UUID recipientUserId
    );

    List<NotificationDelivery>
    findTop50ByChannelAndStatusInAndNextAttemptAtLessThanEqualOrderByCreatedAtAsc(
            String channel,
            List<String> statuses,
            OffsetDateTime now
    );

    long countByStatus(String status);
}
