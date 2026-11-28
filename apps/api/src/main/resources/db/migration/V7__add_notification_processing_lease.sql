
ALTER TABLE notification_deliveries
    ADD COLUMN processing_started_at TIMESTAMPTZ;

CREATE INDEX idx_notification_deliveries_processing
    ON notification_deliveries (processing_started_at)
    WHERE status = 'PROCESSING';
