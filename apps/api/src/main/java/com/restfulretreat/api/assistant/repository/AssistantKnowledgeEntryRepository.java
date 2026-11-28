package com.restfulretreat.api.assistant.repository;

import com.restfulretreat.api.assistant.entity.AssistantKnowledgeEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List; import java.util.UUID;

public interface AssistantKnowledgeEntryRepository extends JpaRepository<AssistantKnowledgeEntry, UUID> {
    List<AssistantKnowledgeEntry> findTop20ByActiveTrueOrderByUpdatedAtDesc();
}
