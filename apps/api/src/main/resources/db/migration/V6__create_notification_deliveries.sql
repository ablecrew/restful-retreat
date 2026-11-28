CREATE TABLE notification_deliveries (
                                         id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

                                         event_key VARCHAR(150) NOT NULL,
                                         recipient_type VARCHAR(30) NOT NULL,
                                         recipient_user_id UUID REFERENCES app_users(id) ON DELETE SET NULL,

                                         channel VARCHAR(20) NOT NULL,
                                         destination VARCHAR(255) NOT NULL,

                                         subject VARCHAR(200),
                                         message TEXT NOT NULL,
                                         payload JSONB NOT NULL DEFAULT '{}'::JSONB,

                                         status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
                                         attempts INTEGER NOT NULL DEFAULT 0,
                                         max_attempts INTEGER NOT NULL DEFAULT 5,

                                         next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                                         last_error TEXT,

                                         created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                                         sent_at TIMESTAMPTZ,

                                         CONSTRAINT chk_notification_deliveries_recipient_type
                                             CHECK (recipient_type IN ('GUEST', 'OWNER', 'ADMIN')),

                                         CONSTRAINT chk_notification_deliveries_channel
                                             CHECK (channel IN ('EMAIL', 'SMS')),

                                         CONSTRAINT chk_notification_deliveries_status
                                             CHECK (status IN ('PENDING', 'PROCESSING', 'SENT', 'FAILED')),

                                         CONSTRAINT chk_notification_deliveries_attempts
                                             CHECK (attempts >= 0 AND max_attempts > 0),

                                         CONSTRAINT uq_notification_delivery_event
                                             UNIQUE (event_key, recipient_type, channel, destination)
);

CREATE INDEX idx_notification_deliveries_pending
    ON notification_deliveries (next_attempt_at, created_at)
    WHERE status IN ('PENDING', 'FAILED');

CREATE INDEX idx_notification_deliveries_recipient
    ON notification_deliveries (recipient_user_id, created_at DESC);