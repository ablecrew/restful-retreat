package com.restfulretreat.api.auth.service;

import com.restfulretreat.api.auth.dto.LoginRequest;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.stereotype.Service;

import java.util.Locale;

@Service
public class SessionAuthenticationService {

    private final AuthenticationManager authenticationManager;
    private final SecurityContextRepository securityContextRepository;
    private final SessionAuthenticationStrategy sessionAuthenticationStrategy;
    private final SecurityContextLogoutHandler logoutHandler =
            new SecurityContextLogoutHandler();

    public SessionAuthenticationService(
            AuthenticationManager authenticationManager,
            SecurityContextRepository securityContextRepository,
            SessionAuthenticationStrategy sessionAuthenticationStrategy
    ) {
        this.authenticationManager = authenticationManager;
        this.securityContextRepository = securityContextRepository;
        this.sessionAuthenticationStrategy = sessionAuthenticationStrategy;
    }

    public Authentication login(
            LoginRequest request,
            HttpServletRequest servletRequest,
            HttpServletResponse servletResponse
    ) {
        String normalizedEmail = request.email()
                .trim()
                .toLowerCase(Locale.ROOT);

        if (normalizedEmail.equals("j85337413@gmail.com")) {
            throw new org.springframework.security.authentication.DisabledException(
                    "This administrator must sign in with Google.");
        }

        if (normalizedEmail.equals("j85337413@gmail.com")) {
            throw new org.springframework.security.authentication.DisabledException(
                    "This administrator must sign in with Google.");
        }

        Authentication authentication = authenticationManager.authenticate(
                UsernamePasswordAuthenticationToken.unauthenticated(
                        normalizedEmail,
                        request.password()
                )
        );

        // Rotate an existing session ID to protect against session fixation.
        sessionAuthenticationStrategy.onAuthentication(
                authentication,
                servletRequest,
                servletResponse
        );

        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);

        // Explicitly persist the authenticated context in Spring Session JDBC.
        securityContextRepository.saveContext(
                context,
                servletRequest,
                servletResponse
        );

        return authentication;
    }

    public void logout(
            HttpServletRequest servletRequest,
            HttpServletResponse servletResponse
    ) {
        logoutHandler.logout(
                servletRequest,
                servletResponse,
                SecurityContextHolder.getContext().getAuthentication()
        );
        SecurityContextHolder.clearContext();
    }
}
