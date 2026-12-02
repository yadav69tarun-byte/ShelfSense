ALTER TABLE surplus_listings
    DROP CONSTRAINT surplus_listings_quantity_available_check,
    ADD CONSTRAINT chk_surplus_listings_quantity_available
        CHECK (quantity_available >= 0);

CREATE TABLE orders (
    id UUID PRIMARY KEY,
    buyer_business_id UUID NOT NULL REFERENCES businesses(id),
    seller_business_id UUID NOT NULL REFERENCES businesses(id),
    total_amount NUMERIC(19,2) NOT NULL CHECK (total_amount > 0),
    status VARCHAR(20) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT chk_orders_status
        CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'COMPLETED'))
);

CREATE TABLE order_items (
    id UUID PRIMARY KEY,
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    listing_id UUID NOT NULL REFERENCES surplus_listings(id),
    product_name VARCHAR(255) NOT NULL,
    quantity NUMERIC(19,3) NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(19,2) NOT NULL CHECK (unit_price > 0),
    subtotal NUMERIC(19,2) NOT NULL CHECK (subtotal > 0),
    CONSTRAINT uk_order_items_order_listing UNIQUE (order_id, listing_id)
);

CREATE TABLE order_status_history (
    id UUID PRIMARY KEY,
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    from_status VARCHAR(20),
    to_status VARCHAR(20) NOT NULL,
    actor_business_id UUID NOT NULL REFERENCES businesses(id),
    note VARCHAR(500),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT chk_order_history_from_status
        CHECK (from_status IS NULL OR from_status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'COMPLETED')),
    CONSTRAINT chk_order_history_to_status
        CHECK (to_status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'COMPLETED'))
);

CREATE INDEX idx_orders_buyer_created ON orders (buyer_business_id, created_at DESC);
CREATE INDEX idx_orders_seller_created ON orders (seller_business_id, created_at DESC);
CREATE INDEX idx_orders_status_created ON orders (status, created_at DESC);
CREATE INDEX idx_order_items_listing ON order_items (listing_id);
CREATE INDEX idx_order_history_order_created ON order_status_history (order_id, created_at, id);
