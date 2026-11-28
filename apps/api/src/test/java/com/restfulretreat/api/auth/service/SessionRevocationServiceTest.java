package com.restfulretreat.api.auth.service;

import org.junit.jupiter.api.Test;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.session.Session;

import java.util.Map;

import static org.mockito.Mockito.*;

class SessionRevocationServiceTest {

    @Test
    @SuppressWarnings("unchecked")
    void revokeAllSessionsDeletesEverySessionForUser() {
        FindByIndexNameSessionRepository<Session> repository =
                mock(FindByIndexNameSessionRepository.class);

        Session firstSession = mock(Session.class);
        Session secondSession = mock(Session.class);

        when(repository.findByPrincipalName("allan.korirc@gmail.com"))
                .thenReturn(Map.of(
                        "session-1", firstSession,
                        "session-2", secondSession
                ));

        SessionRevocationService service =
                new SessionRevocationService(repository);

        service.revokeAllSessions(" Allan.Korirc@gmail.com ");

        verify(repository).findByPrincipalName("allan.korirc@gmail.com");
        verify(repository).deleteById("session-1");
        verify(repository).deleteById("session-2");
    }
}