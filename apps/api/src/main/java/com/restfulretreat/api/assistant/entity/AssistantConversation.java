package com.restfulretreat.api.assistant.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "assistant_conversations")
public class AssistantConversation {
    @Id @GeneratedValue(strategy = GenerationType.UUID) private UUID id;
    @Column(name = "user_id", nullable = false) private UUID userId;
    @Column(nullable = false, length = 150) private String title;
    @CreationTimestamp @Column(name = "created_at", nullable = false, updatable = false) private OffsetDateTime createdAt;
    @UpdateTimestamp @Column(name = "updated_at", nullable = false) private OffsetDateTime updatedAt;
    protected AssistantConversation() {}
    public AssistantConversation(UUID userId, String title) { this.userId=userId; this.title=(title == null || title.isBlank()) ? "New conversation" : title.trim(); }
    public UUID getId(){return id;} public UUID getUserId(){return userId;} public String getTitle(){return title;}
    public OffsetDateTime getCreatedAt(){return createdAt;} public OffsetDateTime getUpdatedAt(){return updatedAt;}
    public void setTitle(String title){this.title=title;} public void touch(){this.updatedAt=OffsetDateTime.now();}
}
