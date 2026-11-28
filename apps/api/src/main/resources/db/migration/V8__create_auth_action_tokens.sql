-- Authentication action tokens:
-- Stores only SHA-256 token hashes, never raw verification/reset tokens.

CREATE TABLE auth_action_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES app_users(id) ON DELETE CASCADE,

    purpose VARCHAR(30) NOT NULL,

    token_hash VARCHAR(64) NOT NULL,

    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    invalidated_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_auth_action_tokens_purpose
        CHECK (purpose IN ('EMAIL_VERIFICATION', 'PASSWORD_RESET')),

    CONSTRAINT chk_auth_action_tokens_hash
        CHECK (token_hash ~ '^[a-f0-9]{64}$'),

    CONSTRAINT chk_auth_action_tokens_expiry
        CHECK (expires_at > created_at),

    CONSTRAINT uq_auth_action_tokens_hash
        UNIQUE (token_hash)
);

-- Only one unconsumed, non-invalidated token per user and purpose.
-- Expired tokens must be invalidated when issuing a replacement.
CREATE UNIQUE INDEX uq_auth_action_tokens_active_user_purpose
    ON auth_action_tokens (user_id, purpose)
    WHERE consumed_at IS NULL
      AND invalidated_at IS NULL;

CREATE INDEX idx_auth_action_tokens_user_purpose
    ON auth_action_tokens (user_id, purpose);

CREATE INDEX idx_auth_action_tokens_expiry
    ON auth_action_tokens (expires_at);

-- Dedicated encrypted payload for authentication emails.
-- Existing booking/payment notification messages remain unchanged.
ALTER TABLE notification_deliveries
    ADD COLUMN encrypted_auth_payload TEXT;

COMMENT ON COLUMN notification_deliveries.encrypted_auth_payload IS
    'Encrypted authentication email payload; never store raw action tokens here.';
