package com.restfulretreat.api.auth.service;

import com.restfulretreat.api.auth.entity.AuthActionToken;
import com.restfulretreat.api.auth.entity.AuthTokenPurpose;
import com.restfulretreat.api.auth.repository.AuthActionTokenRepository;
import com.restfulretreat.api.users.entity.AppUser;
import com.restfulretreat.api.users.repository.AppUserRepository;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;

import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

@Service
public class AuthActionTokenService {

    private final AppUserRepository appUserRepository;
    private final AuthActionTokenRepository tokenRepository;
    private final SecureRandom secureRandom = new SecureRandom();

    private final Duration verificationTokenTtl;
    private final Duration passwordResetTokenTtl;

    public AuthActionTokenService(
            AppUserRepository appUserRepository,
            AuthActionTokenRepository tokenRepository,
            @Value("${app.auth.email-verification-token-ttl:PT24H}")
            Duration verificationTokenTtl,
            @Value("${app.auth.password-reset-token-ttl:PT30M}")
            Duration passwordResetTokenTtl
    ) {
        this.appUserRepository = appUserRepository;
        this.tokenRepository = tokenRepository;
        this.verificationTokenTtl = verificationTokenTtl;
        this.passwordResetTokenTtl = passwordResetTokenTtl;

        validateTtl(verificationTokenTtl, "email verification");
        validateTtl(passwordResetTokenTtl, "password reset");
    }

    /**
     * Issues a new token and invalidates any previous outstanding token
     * for the same user and purpose.
     *
     * The raw token is returned once so the caller can place it in an
     * encrypted email payload. It must never be persisted or logged.
     */
    @Transactional
    public String issueToken(UUID userId, AuthTokenPurpose purpose) {
        AppUser user = appUserRepository.findByIdForUpdate(userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("User does not exist")
                );

        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);

        tokenRepository.invalidateOutstandingTokens(
                userId,
                purpose,
                now
        );

        String rawToken = generateRawToken();
        String tokenHash = hashToken(rawToken);

        Duration ttl = getTtl(purpose);

        AuthActionToken token = new AuthActionToken(
                user,
                purpose,
                tokenHash,
                now.plus(ttl)
        );

        tokenRepository.saveAndFlush(token);

        return rawToken;
    }

    /**
     * Finds and locks a usable token.
     *
     * Call this method from a surrounding @Transactional service method.
     * The caller must update the relevant user state and consume the token
     * in that same transaction.
     */
    public AuthActionToken findUsableToken(
            String rawToken,
            AuthTokenPurpose purpose
    ) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new IllegalArgumentException("Invalid token");
        }

        String tokenHash = hashToken(rawToken);

        AuthActionToken token = tokenRepository
                .findUsableTokenForUpdate(tokenHash, purpose)
                .orElseThrow(() ->
                        new IllegalArgumentException("Invalid or expired token")
                );

        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);

        if (!token.isUsableAt(now)) {
            throw new IllegalArgumentException("Invalid or expired token");
        }

        return token;
    }

    public void consume(AuthActionToken token) {
        token.consume(OffsetDateTime.now(ZoneOffset.UTC));
    }

    private String generateRawToken() {
        byte[] bytes = new byte[32];
        secureRandom.nextBytes(bytes);

        return Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(bytes);
    }

    private String hashToken(String rawToken) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(
                    rawToken.getBytes(java.nio.charset.StandardCharsets.UTF_8)
            );

            return HexFormat.of().formatHex(hash);

        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(
                    "SHA-256 is unavailable",
                    exception
            );
        }
    }

    private Duration getTtl(AuthTokenPurpose purpose) {
        return switch (purpose) {
            case EMAIL_VERIFICATION -> verificationTokenTtl;
            case PASSWORD_RESET -> passwordResetTokenTtl;
        };
    }

    private void validateTtl(Duration ttl, String purpose) {
        if (ttl == null || ttl.isZero() || ttl.isNegative()) {
            throw new IllegalArgumentException(
                    "Invalid " + purpose + " token lifetime"
            );
        }
    }
}