ALTER TABLE orders ADD COLUMN pay_token TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN payment_method TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN mpesa_phone TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN mpesa_checkout_id TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN mpesa_receipt TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN payment_note TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN payment_started_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN last_query_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN paid_at TEXT;

CREATE INDEX idx_orders_checkout ON orders(mpesa_checkout_id);
CREATE INDEX idx_orders_status ON orders(status, payment_started_at);

ALTER TABLE images ADD COLUMN thumb BLOB;
