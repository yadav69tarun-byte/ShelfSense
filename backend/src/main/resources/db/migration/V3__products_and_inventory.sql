CREATE TABLE products (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    sku VARCHAR(100) NOT NULL UNIQUE,
    category VARCHAR(100) NOT NULL,
    description VARCHAR(2000),
    unit VARCHAR(30) NOT NULL,
    image_url VARCHAR(1000),
    created_by_business_id UUID NOT NULL REFERENCES businesses(id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE UNIQUE INDEX uq_products_sku_case_insensitive ON products (upper(sku));
CREATE INDEX idx_products_category ON products(category);
CREATE INDEX idx_products_created_by_business_id ON products(created_by_business_id);

CREATE TABLE inventory_items (
    id UUID PRIMARY KEY,
    business_id UUID NOT NULL REFERENCES businesses(id),
    product_id UUID NOT NULL REFERENCES products(id),
    quantity NUMERIC(19,3) NOT NULL CHECK (quantity >= 0),
    unit_price NUMERIC(19,2) NOT NULL CHECK (unit_price >= 0),
    batch_number VARCHAR(100) NOT NULL,
    expiry_date DATE,
    status VARCHAR(20) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uk_inventory_business_product_batch UNIQUE (business_id, product_id, batch_number),
    CONSTRAINT chk_inventory_batch_number CHECK (length(trim(batch_number)) > 0),
    CONSTRAINT chk_inventory_status CHECK (status IN ('ACTIVE', 'LOW_STOCK', 'OUT_OF_STOCK')),
    CONSTRAINT chk_inventory_quantity_status CHECK (
        (quantity = 0 AND status = 'OUT_OF_STOCK')
        OR (quantity > 0 AND quantity <= 10 AND status = 'LOW_STOCK')
        OR (quantity > 10 AND status = 'ACTIVE')
    )
);

CREATE UNIQUE INDEX uq_inventory_business_product_batch_ci
    ON inventory_items (business_id, product_id, lower(batch_number));
CREATE INDEX idx_inventory_business_id ON inventory_items(business_id);
CREATE INDEX idx_inventory_expiry_date ON inventory_items(expiry_date);
CREATE INDEX idx_inventory_product_id ON inventory_items(product_id);
