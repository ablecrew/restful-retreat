CREATE TABLE property_images (
                                 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                                 property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
                                 room_id UUID REFERENCES rooms(id) ON DELETE CASCADE,
                                 storage_path VARCHAR(700) NOT NULL UNIQUE,
                                 public_url TEXT NOT NULL,
                                 alt_text VARCHAR(255),
                                 sort_order INTEGER NOT NULL DEFAULT 0,
                                 is_primary BOOLEAN NOT NULL DEFAULT FALSE,
                                 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                                 CONSTRAINT chk_property_images_sort_order CHECK (sort_order >= 0)
);

CREATE INDEX idx_property_images_property_order
    ON property_images(property_id, room_id, sort_order, created_at);

CREATE UNIQUE INDEX uq_property_images_property_primary
    ON property_images(property_id)
    WHERE room_id IS NULL AND is_primary = TRUE;

CREATE UNIQUE INDEX uq_property_images_room_primary
    ON property_images(room_id)
    WHERE room_id IS NOT NULL AND is_primary = TRUE;
