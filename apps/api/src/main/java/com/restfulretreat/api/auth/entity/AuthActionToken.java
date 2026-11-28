package com.restfulretreat.api.auth.entity;

import com.restfulretreat.api.users.entity.AppUser;
import jakarta.persistence.*;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(
        name = "auth_action_tokens",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uq_auth_action_tokens_hash",
                        columnNames = "token_hash"
                )
        }
)
public class AuthActionToken {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private AppUser user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private AuthTokenPurpose purpose;

    @Column(name = "token_hash", nullable = false, length = 64)
    private String tokenHash;

    @Column(name = "expires_at", nullable = false)
    private OffsetDateTime expiresAt;

    @Column(name = "consumed_at")
    private OffsetDateTime consumedAt;

    @Column(name = "invalidated_at")
    private OffsetDateTime invalidatedAt;

    @Column(name = "created_at", nullable = false,
            insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    protected AuthActionToken() {
    }

    public AuthActionToken(
            AppUser user,
            AuthTokenPurpose purpose,
            String tokenHash,
            OffsetDateTime expiresAt
    ) {
        this.user = user;
        this.purpose = purpose;
        this.tokenHash = tokenHash;
        this.expiresAt = expiresAt;
    }

    public UUID getId() {
        return id;
    }

    public AppUser getUser() {
        return user;
    }

    public AuthTokenPurpose getPurpose() {
        return purpose;
    }

    public String getTokenHash() {
        return tokenHash;
    }

    public OffsetDateTime getExpiresAt() {
        return expiresAt;
    }

    public OffsetDateTime getConsumedAt() {
        return consumedAt;
    }

    public OffsetDateTime getInvalidatedAt() {
        return invalidatedAt;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public void consume(OffsetDateTime now) {
        this.consumedAt = now;
    }

    public void invalidate(OffsetDateTime now) {
        this.invalidatedAt = now;
    }

    public boolean isUsableAt(OffsetDateTime now) {
        return consumedAt == null
                && invalidatedAt == null
                && expiresAt.isAfter(now);
    }
}