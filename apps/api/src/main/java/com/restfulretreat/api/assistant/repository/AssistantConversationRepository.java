package com.restfulretreat.api.assistant.repository;

import com.restfulretreat.api.assistant.entity.AssistantConversation;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List; import java.util.Optional; import java.util.UUID;

public interface AssistantConversationRepository extends JpaRepository<AssistantConversation, UUID> {
    List<AssistantConversation> findByUserIdOrderByUpdatedAtDesc(UUID userId);
    Optional<AssistantConversation> findByIdAndUserId(UUID id, UUID userId);
}
