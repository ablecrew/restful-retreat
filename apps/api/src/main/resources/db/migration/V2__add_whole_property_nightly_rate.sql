ALTER TABLE properties
    ADD COLUMN whole_property_price_per_night NUMERIC(12, 2);

ALTER TABLE properties
    ADD CONSTRAINT chk_properties_whole_property_price
        CHECK (
            whole_property_price_per_night IS NULL
                OR whole_property_price_per_night >= 0
            );