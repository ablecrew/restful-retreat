package com.restfulretreat.api.assistant.dto;

public record SendAssistantMessageResponse(
        AssistantMessageResponse userMessage, AssistantMessageResponse assistantMessage
) {}
