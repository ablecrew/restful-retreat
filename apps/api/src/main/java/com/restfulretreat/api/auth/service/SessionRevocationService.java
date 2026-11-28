package com.restfulretreat.api.auth.service;

import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.session.Session;
import org.springframework.stereotype.Service;

import java.util.Locale;
import java.util.Map;

@Service
public class SessionRevocationService {

    private final FindByIndexNameSessionRepository<? extends Session>
            sessionRepository;

    public SessionRevocationService(
            FindByIndexNameSessionRepository<? extends Session> sessionRepository
    ) {
        this.sessionRepository = sessionRepository;
    }

    public void revokeAllSessions(String email) {
        if (email == null || email.isBlank()) {
            return;
        }

        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);

        Map<String, ? extends Session> sessions =
                sessionRepository.findByPrincipalName(normalizedEmail);

        sessions.keySet().forEach(sessionRepository::deleteById);
    }
}