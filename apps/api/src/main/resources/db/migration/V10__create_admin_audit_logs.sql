CREATE TABLE admin_audit_logs (
                                  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                                  actor_email VARCHAR(255) NOT NULL,
                                  action VARCHAR(80) NOT NULL,
                                  target_type VARCHAR(80) NOT NULL,
                                  target_id UUID,
                                  details TEXT,
                                  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_admin_audit_logs_created_at
    ON admin_audit_logs (created_at DESC);

CREATE INDEX idx_admin_audit_logs_target
    ON admin_audit_logs (target_type, target_id);
