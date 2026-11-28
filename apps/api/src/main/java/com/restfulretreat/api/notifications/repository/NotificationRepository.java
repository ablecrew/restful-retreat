package com.restfulretreat.api.notifications.repository;

import com.restfulretreat.api.notifications.entity.Notification;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface NotificationRepository extends JpaRepository<Notification, UUID> {

    Page<Notification> findByUserIdAndChannelOrderByCreatedAtDesc(
            UUID userId,
            String channel,
            Pageable pageable
    );

    Optional<Notification> findByIdAndUserIdAndChannel(
            UUID id,
            UUID userId,
            String channel
    );
}
