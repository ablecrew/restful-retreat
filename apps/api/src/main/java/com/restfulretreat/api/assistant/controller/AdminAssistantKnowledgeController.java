package com.restfulretreat.api.assistant.controller;

import com.restfulretreat.api.assistant.dto.CreateKnowledgeEntryRequest;
import com.restfulretreat.api.assistant.dto.KnowledgeEntryResponse;
import com.restfulretreat.api.assistant.service.AssistantService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.List; import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/assistant/knowledge")
@PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
public class AdminAssistantKnowledgeController {
    private final AssistantService service;
    public AdminAssistantKnowledgeController(AssistantService service){this.service=service;}

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public KnowledgeEntryResponse create(@Valid @RequestBody CreateKnowledgeEntryRequest request,Authentication authentication){return service.createKnowledge(authentication.getName(),request);}

    @GetMapping
    public List<KnowledgeEntryResponse> list(){return service.listKnowledge();}

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id){service.deleteKnowledge(id);}
}
