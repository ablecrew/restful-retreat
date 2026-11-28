package com.restfulretreat.api.auth.repository;

import com.restfulretreat.api.auth.entity.AuthActionToken;
import com.restfulretreat.api.auth.entity.AuthTokenPurpose;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

public interface AuthActionTokenRepository
        extends JpaRepository<AuthActionToken, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        SELECT token
        FROM AuthActionToken token
        WHERE token.tokenHash = :tokenHash
          AND token.purpose = :purpose
          AND token.consumedAt IS NULL
          AND token.invalidatedAt IS NULL
        """)
    Optional<AuthActionToken> findUsableTokenForUpdate(
            @Param("tokenHash") String tokenHash,
            @Param("purpose") AuthTokenPurpose purpose
    );

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
        UPDATE AuthActionToken token
        SET token.invalidatedAt = :now
        WHERE token.user.id = :userId
          AND token.purpose = :purpose
          AND token.consumedAt IS NULL
          AND token.invalidatedAt IS NULL
        """)
    int invalidateOutstandingTokens(
            @Param("userId") UUID userId,
            @Param("purpose") AuthTokenPurpose purpose,
            @Param("now") OffsetDateTime now
    );
}