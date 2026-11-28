package com.restfulretreat.api.assistant.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.CreationTimestamp;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "assistant_messages")
public class AssistantMessage {
    @Id @GeneratedValue(strategy = GenerationType.UUID) private UUID id;
    @Column(name = "conversation_id", nullable = false) private UUID conversationId;
    @Column(nullable = false, length = 20) private String role;
    @Column(nullable = false, columnDefinition = "text") private String content;
    @CreationTimestamp @Column(name = "created_at", nullable = false, updatable = false) private OffsetDateTime createdAt;
    protected AssistantMessage() {}
    public AssistantMessage(UUID conversationId, String role, String content){this.conversationId=conversationId;this.role=role;this.content=content;}
    public UUID getId(){return id;} public UUID getConversationId(){return conversationId;} public String getRole(){return role;}
    public String getContent(){return content;} public OffsetDateTime getCreatedAt(){return createdAt;}
}
