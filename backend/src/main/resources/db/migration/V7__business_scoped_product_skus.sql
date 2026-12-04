ALTER TABLE products DROP CONSTRAINT IF EXISTS products_sku_key;
DROP INDEX IF EXISTS uq_products_sku_case_insensitive;

CREATE UNIQUE INDEX uq_products_business_sku_ci
    ON products (created_by_business_id, upper(sku));
