-- Existing accounts keep their local credentials. OAuth identities are scoped to the provider.
ALTER TABLE users
    ALTER COLUMN password_hash DROP NOT NULL,
    ADD COLUMN provider VARCHAR(20) NOT NULL DEFAULT 'LOCAL',
    ADD COLUMN provider_id VARCHAR(255),
    ADD COLUMN avatar_url TEXT,
    ADD CONSTRAINT uq_users_provider UNIQUE (provider, provider_id),
    ADD CONSTRAINT users_provider_credentials CHECK (
        (provider = 'LOCAL' AND provider_id IS NULL
            AND password_hash IS NOT NULL AND password_hash ~ '[^[:space:]]')
        OR
        (provider IN ('GOOGLE', 'GITHUB') AND password_hash IS NULL
            AND provider_id IS NOT NULL AND provider_id ~ '^[^[:space:]]+$')
    );

-- Record successful receipt and document delivery only after the order is complete.
ALTER TABLE orders
    ADD COLUMN delivered_at TIMESTAMPTZ,
    ADD CONSTRAINT orders_delivery_after_completion CHECK (
        delivered_at IS NULL OR (status = 'COMPLETED' AND delivered_at >= completed_at)
    );

CREATE INDEX orders_awaiting_delivery ON orders (completed_at, id)
    WHERE status = 'COMPLETED' AND delivered_at IS NULL;
