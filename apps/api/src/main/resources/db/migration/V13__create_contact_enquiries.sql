CREATE TABLE contact_enquiries (
                                   id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                                   name VARCHAR(120) NOT NULL,
                                   email VARCHAR(255) NOT NULL,
                                   subject VARCHAR(180) NOT NULL,
                                   message TEXT NOT NULL,
                                   status VARCHAR(20) NOT NULL DEFAULT 'NEW',
                                   created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                                   updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                                   CONSTRAINT chk_contact_enquiries_status
                                       CHECK (status IN ('NEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'))
);

CREATE INDEX idx_contact_enquiries_status_created
    ON contact_enquiries (status, created_at DESC);
