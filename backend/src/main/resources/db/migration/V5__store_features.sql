CREATE TABLE wishlist (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    added_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (user_id, product_id)
);
CREATE INDEX wishlist_recent ON wishlist(user_id, added_at DESC, product_id);

CREATE TABLE recent_views (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    viewed_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (user_id, product_id)
);
CREATE INDEX recent_views_order ON recent_views(user_id, viewed_at DESC, product_id);

CREATE TABLE product_reviews (
    order_id UUID PRIMARY KEY REFERENCES orders(id),
    rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    body VARCHAR(1500) NOT NULL CHECK (btrim(body) <> ''),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- Publication and refund changes take effect on reads, even for old reviews.
CREATE VIEW visible_reviews AS
SELECT o.product_id, r.order_id, r.rating, r.body, r.updated_at
FROM product_reviews r JOIN orders o ON o.id=r.order_id
JOIN products p ON p.id=o.product_id JOIN users u ON u.id=o.user_id
WHERE o.status='COMPLETED' AND p.status='PUBLISHED' AND u.status='ACTIVE'
  AND NOT EXISTS (SELECT 1 FROM ledger_transactions l WHERE l.order_id=o.id AND l.entry_type='REFUND');

CREATE TABLE vouchers (
    code VARCHAR(32) PRIMARY KEY CHECK (code ~ '^[A-Z0-9_-]{3,32}$'),
    percent_off INTEGER NOT NULL CHECK (percent_off BETWEEN 1 AND 99),
    max_uses INTEGER NOT NULL CHECK (max_uses > 0),
    expires_at TIMESTAMPTZ NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE order_vouchers (
    order_id UUID PRIMARY KEY REFERENCES orders(id),
    code VARCHAR(32) NOT NULL REFERENCES vouchers(code),
    list_price BIGINT NOT NULL CHECK (list_price > 0)
);
CREATE INDEX voucher_usage ON order_vouchers(code);
