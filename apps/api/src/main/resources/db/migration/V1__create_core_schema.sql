
-- V1__create_core_schema.sql
-- Restful Retreat: initial application schema

-- =========================================================
-- 1. USERS AND ROLES
-- =========================================================

CREATE TABLE app_users (
                           id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                           email VARCHAR(255) NOT NULL,
                           password_hash VARCHAR(255),
                           first_name VARCHAR(100) NOT NULL,
                           last_name VARCHAR(100) NOT NULL,
                           phone_number VARCHAR(30),
                           is_active BOOLEAN NOT NULL DEFAULT TRUE,
                           email_verified BOOLEAN NOT NULL DEFAULT FALSE,
                           created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                           updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

                           CONSTRAINT uq_app_users_email UNIQUE (email)
);

CREATE TABLE roles (
                       id SMALLINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                       name VARCHAR(30) NOT NULL UNIQUE,
                       description VARCHAR(255)
);

INSERT INTO roles (name, description)
VALUES
    ('GUEST', 'Can search and book accommodation'),
    ('OWNER', 'Can manage owned properties and rooms'),
    ('ADMIN', 'Can administer the platform');

CREATE TABLE user_roles (
                            user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
                            role_id SMALLINT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
                            assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

                            PRIMARY KEY (user_id, role_id)
);

-- =========================================================
-- 2. PROPERTIES
-- =========================================================

CREATE TABLE properties (
                            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                            owner_id UUID NOT NULL REFERENCES app_users(id) ON DELETE RESTRICT,

                            name VARCHAR(200) NOT NULL,
                            description TEXT,
                            property_type VARCHAR(40) NOT NULL,
                            status VARCHAR(20) NOT NULL DEFAULT 'DRAFT',

                            address_line VARCHAR(255),
                            city VARCHAR(100) NOT NULL,
                            county VARCHAR(100),
                            country VARCHAR(100) NOT NULL DEFAULT 'Kenya',
                            postal_code VARCHAR(20),
                            latitude NUMERIC(9, 6),
                            longitude NUMERIC(9, 6),

                            currency CHAR(3) NOT NULL DEFAULT 'KES',
                            check_in_time TIME,
                            check_out_time TIME,
                            max_guests INTEGER NOT NULL DEFAULT 1,

                            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

                            CONSTRAINT chk_properties_type
                                CHECK (property_type IN (
                                                         'HOTEL', 'APARTMENT', 'HOUSE', 'VILLA',
                                                         'HOSTEL', 'GUESTHOUSE', 'COTTAGE', 'OTHER'
                                    )),
                            CONSTRAINT chk_properties_status
                                CHECK (status IN (
                                                  'DRAFT', 'PUBLISHED', 'SUSPENDED', 'ARCHIVED'
                                    )),
                            CONSTRAINT chk_properties_currency
                                CHECK (currency ~ '^[A-Z]{3}$'),
    CONSTRAINT chk_properties_max_guests
        CHECK (max_guests > 0),
    CONSTRAINT chk_properties_latitude
        CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
    CONSTRAINT chk_properties_longitude
        CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180)
);

-- =========================================================
-- 3. ROOMS OR BOOKABLE UNITS
-- =========================================================

CREATE TABLE rooms (
                       id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                       property_id UUID NOT NULL REFERENCES properties(id) ON DELETE RESTRICT,

                       name VARCHAR(150) NOT NULL,
                       description TEXT,
                       room_type VARCHAR(40) NOT NULL DEFAULT 'STANDARD',
                       status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',

                       capacity INTEGER NOT NULL DEFAULT 1,
                       quantity INTEGER NOT NULL DEFAULT 1,
                       price_per_night NUMERIC(12, 2) NOT NULL,
                       currency CHAR(3) NOT NULL DEFAULT 'KES',

                       created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                       updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Supports a composite booking foreign key that ensures
    -- the selected room belongs to the selected property.
                       CONSTRAINT uq_rooms_id_property UNIQUE (id, property_id),

                       CONSTRAINT chk_rooms_type
                           CHECK (room_type IN (
                                                'STANDARD', 'DELUXE', 'SUITE', 'DORMITORY',
                                                'PRIVATE', 'ENTIRE_UNIT', 'OTHER'
                               )),
                       CONSTRAINT chk_rooms_status
                           CHECK (status IN ('ACTIVE', 'INACTIVE', 'MAINTENANCE')),
                       CONSTRAINT chk_rooms_capacity CHECK (capacity > 0),
                       CONSTRAINT chk_rooms_quantity CHECK (quantity > 0),
                       CONSTRAINT chk_rooms_price CHECK (price_per_night >= 0),
                       CONSTRAINT chk_rooms_currency
                           CHECK (currency ~ '^[A-Z]{3}$')
    );

-- =========================================================
-- 4. AMENITIES
-- =========================================================

CREATE TABLE amenities (
                           id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                           name VARCHAR(100) NOT NULL UNIQUE,
                           description VARCHAR(255),
                           created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE property_amenities (
                                    property_id UUID NOT NULL
                                        REFERENCES properties(id) ON DELETE CASCADE,
                                    amenity_id UUID NOT NULL
                                        REFERENCES amenities(id) ON DELETE RESTRICT,

                                    PRIMARY KEY (property_id, amenity_id)
);

CREATE TABLE room_amenities (
                                room_id UUID NOT NULL
                                    REFERENCES rooms(id) ON DELETE CASCADE,
                                amenity_id UUID NOT NULL
                                    REFERENCES amenities(id) ON DELETE RESTRICT,

                                PRIMARY KEY (room_id, amenity_id)
);

-- =========================================================
-- 5. BOOKINGS
-- =========================================================

CREATE TABLE bookings (
                          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                          booking_reference VARCHAR(30) NOT NULL UNIQUE,

                          guest_id UUID NOT NULL REFERENCES app_users(id) ON DELETE RESTRICT,
                          property_id UUID NOT NULL REFERENCES properties(id) ON DELETE RESTRICT,
                          room_id UUID,

                          booking_scope VARCHAR(20) NOT NULL,
                          status VARCHAR(25) NOT NULL DEFAULT 'PENDING',

                          check_in DATE NOT NULL,
                          check_out DATE NOT NULL,
                          guests_count INTEGER NOT NULL DEFAULT 1,

    -- Price snapshot captured when the booking is created.
                          nightly_rate NUMERIC(12, 2) NOT NULL,
                          total_amount NUMERIC(12, 2) NOT NULL,
                          currency CHAR(3) NOT NULL DEFAULT 'KES',

                          special_requests TEXT,
                          cancellation_reason TEXT,
                          confirmed_at TIMESTAMPTZ,
                          cancelled_at TIMESTAMPTZ,

                          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

                          CONSTRAINT fk_bookings_room_property
                              FOREIGN KEY (room_id, property_id)
                                  REFERENCES rooms (id, property_id)
                                  ON DELETE RESTRICT,

                          CONSTRAINT chk_bookings_scope
                              CHECK (booking_scope IN ('ROOM', 'WHOLE_PROPERTY')),

                          CONSTRAINT chk_bookings_scope_room
                              CHECK (
                                  (booking_scope = 'ROOM' AND room_id IS NOT NULL)
                                      OR
                                  (booking_scope = 'WHOLE_PROPERTY' AND room_id IS NULL)
                                  ),

                          CONSTRAINT chk_bookings_status
                              CHECK (status IN (
                                                'PENDING', 'CONFIRMED', 'CANCELLED',
                                                'COMPLETED', 'REJECTED', 'EXPIRED'
                                  )),

                          CONSTRAINT chk_bookings_dates
                              CHECK (check_out > check_in),

                          CONSTRAINT chk_bookings_guests
                              CHECK (guests_count > 0),

                          CONSTRAINT chk_bookings_nightly_rate
                              CHECK (nightly_rate >= 0),

                          CONSTRAINT chk_bookings_total
                              CHECK (total_amount >= 0),

                          CONSTRAINT chk_bookings_currency
                              CHECK (currency ~ '^[A-Z]{3}$')
    );

-- =========================================================
-- 6. PAYMENTS
-- =========================================================

CREATE TABLE payments (
                          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                          booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,

                          provider VARCHAR(30) NOT NULL,
                          provider_reference VARCHAR(255) UNIQUE,
                          idempotency_key VARCHAR(255) UNIQUE,

                          status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
                          amount NUMERIC(12, 2) NOT NULL,
                          currency CHAR(3) NOT NULL DEFAULT 'KES',

                          payment_method VARCHAR(30),
                          transaction_reference VARCHAR(255),
                          failure_reason TEXT,

                          initiated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                          completed_at TIMESTAMPTZ,
                          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

                          CONSTRAINT chk_payments_provider
                              CHECK (provider IN ('MPESA', 'CARD', 'OTHER')),

                          CONSTRAINT chk_payments_status
                              CHECK (status IN (
                                                'PENDING', 'PROCESSING', 'SUCCESS',
                                                'FAILED', 'CANCELLED', 'REFUNDED'
                                  )),

                          CONSTRAINT chk_payments_amount CHECK (amount > 0),

                          CONSTRAINT chk_payments_currency
                              CHECK (currency ~ '^[A-Z]{3}$')
    );

-- =========================================================
-- 7. NOTIFICATIONS
-- =========================================================

CREATE TABLE notifications (
                               id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                               user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
                               booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL,

                               notification_type VARCHAR(50) NOT NULL,
                               channel VARCHAR(20) NOT NULL DEFAULT 'IN_APP',
                               title VARCHAR(200) NOT NULL,
                               message TEXT NOT NULL,

                               payload JSONB NOT NULL DEFAULT '{}'::JSONB,
                               status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
                               read_at TIMESTAMPTZ,
                               sent_at TIMESTAMPTZ,

                               created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

                               CONSTRAINT chk_notifications_channel
                                   CHECK (channel IN ('IN_APP', 'EMAIL', 'SMS', 'PUSH')),

                               CONSTRAINT chk_notifications_status
                                   CHECK (status IN ('PENDING', 'SENT', 'FAILED', 'READ'))
);

-- =========================================================
-- 8. INDEXES
-- =========================================================

CREATE INDEX idx_user_roles_role_id
    ON user_roles (role_id);

CREATE INDEX idx_properties_owner_id
    ON properties (owner_id);

CREATE INDEX idx_properties_discovery
    ON properties (status, city, property_type);

CREATE INDEX idx_rooms_property_status
    ON rooms (property_id, status);

CREATE INDEX idx_property_amenities_amenity
    ON property_amenities (amenity_id);

CREATE INDEX idx_room_amenities_amenity
    ON room_amenities (amenity_id);

CREATE INDEX idx_bookings_guest_created
    ON bookings (guest_id, created_at DESC);

CREATE INDEX idx_bookings_property_dates
    ON bookings (property_id, check_in, check_out);

CREATE INDEX idx_bookings_room_dates
    ON bookings (room_id, check_in, check_out)
    WHERE room_id IS NOT NULL;

CREATE INDEX idx_bookings_active_status
    ON bookings (status, check_in, check_out)
    WHERE status IN ('PENDING', 'CONFIRMED');

CREATE INDEX idx_payments_booking_created
    ON payments (booking_id, created_at DESC);

CREATE INDEX idx_notifications_user_created
    ON notifications (user_id, created_at DESC);

CREATE INDEX idx_notifications_pending
    ON notifications (status, created_at)
    WHERE status = 'PENDING';
