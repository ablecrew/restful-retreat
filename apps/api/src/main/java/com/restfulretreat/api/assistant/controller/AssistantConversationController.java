package com.restfulretreat.api.assistant.controller;

import com.restfulretreat.api.assistant.dto.*;
import com.restfulretreat.api.assistant.service.AssistantService;
import jakarta.annotation.PreDestroy;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@RestController
@RequestMapping("/api/v1/assistant")
public class AssistantConversationController {

    private static final Logger log =
            LoggerFactory.getLogger(AssistantConversationController.class);

    private static final long STREAM_TIMEOUT_MS = 120_000L;

    private final AssistantService service;

    // One cheap virtual thread per streamed reply (needs Java 21+).
    // On Java 17 use Executors.newCachedThreadPool() instead.
    private final ExecutorService streamExecutor =
            Executors.newVirtualThreadPerTaskExecutor();

    public AssistantConversationController(AssistantService service) {
        this.service = service;
    }

    @PostMapping("/conversations")
    @ResponseStatus(HttpStatus.CREATED)
    public ConversationSummaryResponse create(
            @RequestBody(required = false) @Valid CreateConversationRequest request,
            Authentication authentication
    ) {
        return service.createConversation(authentication.getName(), request);
    }

    @GetMapping("/conversations")
    public List<ConversationSummaryResponse> list(Authentication authentication) {
        return service.listConversations(authentication.getName());
    }

    @GetMapping("/conversations/{conversationId}")
    public ConversationResponse get(
            @PathVariable UUID conversationId,
            Authentication authentication
    ) {
        return service.getConversation(authentication.getName(), conversationId);
    }

    @PostMapping("/conversations/{conversationId}/messages")
    public SendAssistantMessageResponse send(
            @PathVariable UUID conversationId,
            @Valid @RequestBody SendAssistantMessageRequest request,
            Authentication authentication
    ) {
        return service.sendMessage(
                authentication.getName(),
                conversationId,
                request
        );
    }

    /**
     * Streaming version of "send". The reply is pushed as Server-Sent Events:
     *
     *   event: chunk   data: {"text":"Hel"}
     *   event: chunk   data: {"text":"lo!"}
     *   event: done    data: {"ok":true}
     *   event: error   data: {"message":"...","status":503}
     */
    @PostMapping(
            path = "/conversations/{conversationId}/messages/stream",
            produces = MediaType.TEXT_EVENT_STREAM_VALUE
    )
    public SseEmitter stream(
            @PathVariable UUID conversationId,
            @Valid @RequestBody SendAssistantMessageRequest request,
            Authentication authentication
    ) {
        // Read the user on the request thread; the worker thread has no
        // security context of its own.
        String email = authentication.getName();

        SseEmitter emitter = new SseEmitter(STREAM_TIMEOUT_MS);

        // Commit the SSE response immediately so the frontend proxy receives
        // response headers before database preparation or Gemini generation.
        try {
            sendEvent(emitter, "connected", Map.of("ok", true));
        } catch (UncheckedIOException exception) {
            emitter.complete();
            return emitter;
        }

        streamExecutor.execute(() -> {
            try {

                service.streamMessage(
                        email,
                        conversationId,
                        request,
                        chunk -> sendEvent(emitter, "chunk", Map.of("text", chunk))
                );

                sendEvent(emitter, "done", Map.of("ok", true));
                emitter.complete();

            } catch (ResponseStatusException exception) {

                sendEventQuietly(emitter, "error", Map.of(
                        "message",
                        exception.getReason() == null
                                ? "Request failed"
                                : exception.getReason(),
                        "status",
                        exception.getStatusCode().value()
                ));
                emitter.complete();

            } catch (Exception exception) {

                if (!(exception instanceof UncheckedIOException)) {
                    log.error(
                            "Streaming failed for conversation {}",
                            conversationId,
                            exception
                    );
                }

                sendEventQuietly(emitter, "error", Map.of(
                        "message", "Something went wrong. Please try again.",
                        "status", 500
                ));
                emitter.complete();
            }
        });

        return emitter;
    }

    @DeleteMapping("/conversations/{conversationId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @PathVariable UUID conversationId,
            Authentication authentication
    ) {
        service.deleteConversation(authentication.getName(), conversationId);
    }

    private void sendEvent(SseEmitter emitter, String name, Object data) {
        try {
            emitter.send(
                    SseEmitter.event()
                            .name(name)
                            .data(data, MediaType.APPLICATION_JSON)
            );
        } catch (IOException exception) {
            // The browser went away. Throwing here also stops the Gemini stream.
            throw new UncheckedIOException(exception);
        }
    }

    private void sendEventQuietly(SseEmitter emitter, String name, Object data) {
        try {
            sendEvent(emitter, name, data);
        } catch (Exception ignored) {
            // Client already disconnected; nothing left to tell it.
        }
    }

    @PreDestroy
    void shutdownStreams() {
        streamExecutor.shutdown();
    }
}