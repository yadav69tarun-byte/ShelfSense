ALTER TABLE inventory_items
    ADD CONSTRAINT uk_inventory_items_id_business UNIQUE (id, business_id);

CREATE TABLE surplus_listings (
    id UUID PRIMARY KEY,
    inventory_item_id UUID NOT NULL,
    seller_business_id UUID NOT NULL REFERENCES businesses(id),
    quantity_available NUMERIC(19,3) NOT NULL CHECK (quantity_available > 0),
    original_price NUMERIC(19,2) NOT NULL CHECK (original_price > 0),
    discounted_price NUMERIC(19,2) NOT NULL CHECK (discounted_price > 0),
    discount_percentage NUMERIC(5,2) NOT NULL CHECK (discount_percentage BETWEEN 0 AND 100),
    reason VARCHAR(100) NOT NULL,
    expiry_date DATE,
    status VARCHAR(20) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_surplus_listings_inventory_seller
        FOREIGN KEY (inventory_item_id, seller_business_id)
        REFERENCES inventory_items (id, business_id),
    CONSTRAINT chk_surplus_listings_reason CHECK (length(trim(reason)) > 0),
    CONSTRAINT chk_surplus_listings_discounted_price
        CHECK (discounted_price <= original_price),
    CONSTRAINT chk_surplus_listings_status
        CHECK (status IN ('ACTIVE', 'PAUSED', 'SOLD_OUT', 'EXPIRED', 'CANCELLED'))
);

CREATE INDEX idx_surplus_listings_inventory_status
    ON surplus_listings (inventory_item_id, status);
CREATE INDEX idx_surplus_listings_seller_status
    ON surplus_listings (seller_business_id, status);
CREATE INDEX idx_surplus_listings_active_expiry
    ON surplus_listings (expiry_date)
    WHERE status = 'ACTIVE';
CREATE INDEX idx_surplus_listings_active_price
    ON surplus_listings (discounted_price)
    WHERE status = 'ACTIVE';
CREATE INDEX idx_surplus_listings_active_discount
    ON surplus_listings (discount_percentage)
    WHERE status = 'ACTIVE';
CREATE INDEX idx_surplus_listings_active_created
    ON surplus_listings (created_at DESC)
    WHERE status = 'ACTIVE';
CREATE INDEX idx_products_name_lower ON products (lower(name));
CREATE INDEX idx_products_sku_lower ON products (lower(sku));
CREATE INDEX idx_businesses_city_lower ON businesses (lower(city));
