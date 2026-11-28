CREATE TABLE mpesa_callback_inbox (
                                      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                                      checkout_request_id VARCHAR(255) NOT NULL,
                                      merchant_request_id VARCHAR(255),
                                      payload JSONB NOT NULL,
                                      processing_status VARCHAR(20) NOT NULL DEFAULT 'RECEIVED',
                                      attempts INTEGER NOT NULL DEFAULT 0,
                                      last_error TEXT,
                                      received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                                      processed_at TIMESTAMPTZ,

                                      CONSTRAINT uq_mpesa_callback_checkout
                                          UNIQUE (checkout_request_id),

                                      CONSTRAINT chk_mpesa_callback_status
                                          CHECK (processing_status IN (
                                                                       'RECEIVED', 'PROCESSING', 'PROCESSED', 'RETRY', 'REJECTED'
                                              ))
);

CREATE INDEX idx_mpesa_callback_pending
    ON mpesa_callback_inbox (processing_status, received_at);