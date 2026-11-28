package com.restfulretreat.api.auth.service;

import com.restfulretreat.api.auth.dto.ResetPasswordRequest;
import com.restfulretreat.api.auth.entity.AuthActionToken;
import com.restfulretreat.api.auth.entity.AuthTokenPurpose;
import com.restfulretreat.api.notifications.service.AuthEmailPayloadEncryptionService;
import com.restfulretreat.api.notifications.service.NotificationService;
import com.restfulretreat.api.users.entity.AppUser;
import com.restfulretreat.api.users.repository.AppUserRepository;
import com.restfulretreat.api.users.repository.UserRoleRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.Locale;
import java.util.UUID;

@Service
public class AuthRecoveryService {

    private static final String GENERIC_EMAIL_MESSAGE =
            "If an eligible account exists for that email address, an email will be sent shortly.";
    private static final String VERIFICATION_SUBJECT =
            "Verify your Restful Retreat email address";
    private static final String RESET_SUBJECT =
            "Reset your Restful Retreat password";

    private final AppUserRepository appUserRepository;
    private final UserRoleRepository userRoleRepository;
    private final AuthActionTokenService tokenService;
    private final PasswordEncoder passwordEncoder;
    private final AuthEmailPayloadEncryptionService encryptionService;
    private final NotificationService notificationService;
    private final SessionRevocationService sessionRevocationService;
    private final String frontendBaseUrl;

    public AuthRecoveryService(
            AppUserRepository appUserRepository,
            UserRoleRepository userRoleRepository,
            AuthActionTokenService tokenService,
            PasswordEncoder passwordEncoder,
            AuthEmailPayloadEncryptionService encryptionService,
            NotificationService notificationService,
            SessionRevocationService sessionRevocationService,
            @Value("${app.frontend.base-url:http://localhost:3000}") String frontendBaseUrl
    ) {
        this.appUserRepository = appUserRepository;
        this.userRoleRepository = userRoleRepository;
        this.tokenService = tokenService;
        this.passwordEncoder = passwordEncoder;
        this.encryptionService = encryptionService;
        this.notificationService = notificationService;
        this.sessionRevocationService = sessionRevocationService;
        this.frontendBaseUrl = frontendBaseUrl.replaceAll("/+$", "");
    }

    @Transactional
    public String resendVerificationEmail(String suppliedEmail) {
        String email = normalizeEmail(suppliedEmail);
        appUserRepository.findByEmail(email).ifPresent(user -> {
            if (user.isActive() && !user.isEmailVerified()) {
                String rawToken = tokenService.issueToken(
                        user.getId(), AuthTokenPurpose.EMAIL_VERIFICATION
                );
                String url = buildActionUrl("/verify-email", rawToken);
                String body = """
                        Hello %s,

                        Please verify your Restful Retreat email address using the link below:

                        %s

                        This link expires in 24 hours. If you did not request this email, you can ignore it.

                        Thank you,
                        The Restful Retreat Team
                        """.formatted(user.getFirstName(), url);
                queueAuthenticationEmail(
                        user, "EMAIL_VERIFICATION", VERIFICATION_SUBJECT, body
                );
            }
        });
        return GENERIC_EMAIL_MESSAGE;
    }

    @Transactional
    public String requestPasswordReset(String suppliedEmail) {
        String email = normalizeEmail(suppliedEmail);
        appUserRepository.findByEmail(email).ifPresent(user -> {
            if (user.isActive()) {
                String rawToken = tokenService.issueToken(
                        user.getId(), AuthTokenPurpose.PASSWORD_RESET
                );
                String url = buildActionUrl("/reset-password", rawToken);
                String body = """
                        Hello %s,

                        We received a request to reset your Restful Retreat password.
                        Use the link below to choose a new password:

                        %s

                        This link expires in 30 minutes. If you did not request a password reset, you can ignore this email.

                        Thank you,
                        The Restful Retreat Team
                        """.formatted(user.getFirstName(), url);
                queueAuthenticationEmail(
                        user, "PASSWORD_RESET", RESET_SUBJECT, body
                );
            }
        });
        return GENERIC_EMAIL_MESSAGE;
    }

    @Transactional
    public void resetPassword(ResetPasswordRequest request) {
        final AuthActionToken token;
        try {
            token = tokenService.findUsableToken(
                    request.token(), AuthTokenPurpose.PASSWORD_RESET
            );
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "The password reset link is invalid or has expired"
            );
        }

        AppUser user = token.getUser();
        if (!user.isActive()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "The password reset link is invalid or has expired"
            );
        }

        if (user.getPasswordHash() != null
                && passwordEncoder.matches(request.newPassword(), user.getPasswordHash())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Your new password must be different from your current password"
            );
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        tokenService.consume(token);
        appUserRepository.saveAndFlush(user);
        sessionRevocationService.revokeAllSessions(user.getEmail());
    }

    private void queueAuthenticationEmail(
            AppUser user,
            String eventPrefix,
            String subject,
            String body
    ) {
        String encryptedPayload = encryptionService.encrypt(body);
        String eventKey = eventPrefix + ":" + user.getId() + ":" + UUID.randomUUID();
        notificationService.queueAuthenticationEmail(
                eventKey,
                resolveRecipientType(user),
                user.getId(),
                user.getEmail(),
                subject,
                encryptedPayload
        );
    }

    private String resolveRecipientType(AppUser user) {
        var roleNames = userRoleRepository.findByUser_Id(user.getId()).stream()
                .map(userRole -> userRole.getRole().getName())
                .map(name -> name.toUpperCase(Locale.ROOT))
                .toList();
        if (roleNames.contains("ADMIN")) return "ADMIN";
        if (roleNames.contains("OWNER")) return "OWNER";
        return "GUEST";
    }

    private String buildActionUrl(String path, String rawToken) {
        return UriComponentsBuilder.fromUriString(frontendBaseUrl)
                .path(path)
                .queryParam("token", rawToken)
                .build()
                .encode()
                .toUriString();
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
