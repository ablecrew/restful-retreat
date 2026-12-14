-- Separate platform-owner privilege from day-to-day administration.
INSERT INTO roles (name, description)
VALUES ('SUPER_ADMIN', 'Full platform governance and privileged account administration')
    ON CONFLICT (name) DO NOTHING;

-- Seed the explicitly designated existing super administrator.
INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id
FROM app_users u
         JOIN roles r ON r.name = 'SUPER_ADMIN'
WHERE lower(u.email) = lower('dandemarasighan@gmail.com')
    ON CONFLICT (user_id, role_id) DO NOTHING;

-- The designated Google administrator must already exist; Google verifies the identity at sign-in.
-- Do not auto-create accounts or silently grant ADMIN if the account is absent.

INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id
FROM app_users u
         JOIN roles r ON r.name = 'ADMIN'
WHERE lower(u.email) = lower('j85337413@gmail.com')
    ON CONFLICT (user_id, role_id) DO NOTHING;

-- Keep the two designated privileged accounts on distinct role tracks.
DELETE FROM user_roles ur
    USING app_users u, roles r
WHERE ur.user_id = u.id
  AND ur.role_id = r.id
  AND lower(u.email) = lower('dandemarasighan@gmail.com')
  AND r.name = 'ADMIN';
