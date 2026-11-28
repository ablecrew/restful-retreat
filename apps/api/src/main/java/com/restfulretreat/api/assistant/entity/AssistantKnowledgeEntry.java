package com.restfulretreat.api.assistant.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "assistant_knowledge_entries")
public class AssistantKnowledgeEntry {
    @Id @GeneratedValue(strategy = GenerationType.UUID) private UUID id;
    @Column(nullable = false, length = 200) private String title;
    @Column(nullable = false, columnDefinition = "text") private String content;
    @Column(length = 100) private String category;
    @Column(nullable = false) private boolean active = true;
    @Column(name = "created_by") private UUID createdBy;
    @CreationTimestamp @Column(name = "created_at", nullable = false, updatable = false) private OffsetDateTime createdAt;
    @UpdateTimestamp @Column(name = "updated_at", nullable = false) private OffsetDateTime updatedAt;
    protected AssistantKnowledgeEntry() {}
    public AssistantKnowledgeEntry(String title,String content,String category,UUID createdBy){this.title=title.trim();this.content=content.trim();this.category=(category==null||category.isBlank())?"GENERAL":category.trim();this.createdBy=createdBy;}
    public UUID getId(){return id;} public String getTitle(){return title;} public String getContent(){return content;}
    public String getCategory(){return category;} public boolean isActive(){return active;} public OffsetDateTime getCreatedAt(){return createdAt;} public OffsetDateTime getUpdatedAt(){return updatedAt;}
}
