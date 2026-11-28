package com.restfulretreat.api.assistant.repository;

import com.restfulretreat.api.assistant.entity.AssistantMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List; import java.util.UUID;

public interface AssistantMessageRepository extends JpaRepository<AssistantMessage, UUID> {
    List<AssistantMessage> findTop30ByConversationIdOrderByCreatedAtDesc(UUID conversationId);
    List<AssistantMessage> findByConversationIdOrderByCreatedAtAsc(UUID conversationId);
}
