-- Existing CARD provider records were created by the Paystack integration.
-- Their payment_method remains CARD unless a later verified Paystack response
-- establishes a different channel.
ALTER TABLE payments
DROP CONSTRAINT chk_payments_provider;

UPDATE payments
SET provider = 'PAYSTACK'
WHERE provider = 'CARD';

ALTER TABLE payments
    ADD CONSTRAINT chk_payments_provider
        CHECK (provider IN ('PAYSTACK', 'MPESA', 'OTHER'));

ALTER TABLE payments
    ADD CONSTRAINT chk_payments_method
        CHECK (
            payment_method IS NULL
                OR payment_method IN ('CARD', 'MOBILE_MONEY', 'MPESA')
            );
