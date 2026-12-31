CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(320) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    role VARCHAR(16) NOT NULL DEFAULT 'CUSTOMER' CHECK (role IN ('CUSTOMER', 'ADMIN')),
    status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'LOCKED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_single_admin ON users (role) WHERE role = 'ADMIN';

CREATE TABLE products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(255) NOT NULL UNIQUE,
    description TEXT NOT NULL,
    category VARCHAR(16) NOT NULL CHECK (category IN ('TECH', 'ACADEMIC', 'TEMPLATE', 'CAREER')),
    price BIGINT NOT NULL CHECK (price >= 0),
    cover_image_url TEXT,
    preview_url TEXT,
    storage_key TEXT NOT NULL CHECK (btrim(storage_key) <> ''),
    download_count INT NOT NULL DEFAULT 0 CHECK (download_count >= 0),
    status VARCHAR(16) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX products_catalog ON products (created_at DESC, id DESC) WHERE status = 'PUBLISHED';

CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_code VARCHAR(20) NOT NULL UNIQUE,
    user_id UUID NOT NULL REFERENCES users(id),
    product_id UUID NOT NULL REFERENCES products(id),
    amount BIGINT NOT NULL CHECK (amount >= 0),
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'COMPLETED', 'CANCELLED')),
    expires_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK ((status = 'COMPLETED') = (completed_at IS NOT NULL)),
    CHECK ((amount = 0 AND status = 'COMPLETED' AND expires_at IS NULL)
        OR (amount > 0 AND expires_at IS NOT NULL AND expires_at > created_at)),
    UNIQUE (id, amount)
);
CREATE UNIQUE INDEX orders_active_purchase ON orders (user_id, product_id)
    WHERE status IN ('PENDING', 'COMPLETED');
CREATE INDEX orders_history ON orders (user_id, created_at DESC, id DESC);
CREATE INDEX orders_expiry ON orders (expires_at) WHERE status = 'PENDING';

CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL UNIQUE REFERENCES orders(id),
    transaction_ref VARCHAR(100) UNIQUE,
    payos_order_code BIGINT NOT NULL UNIQUE CHECK (payos_order_code > 0),
    amount BIGINT NOT NULL CHECK (amount > 0),
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SUCCEEDED', 'FAILED')),
    raw_webhook_payload TEXT,
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    FOREIGN KEY (order_id, amount) REFERENCES orders(id, amount),
    CHECK ((status = 'SUCCEEDED') = (paid_at IS NOT NULL)),
    CHECK (status <> 'SUCCEEDED' OR (transaction_ref IS NOT NULL AND btrim(transaction_ref) <> ''
        AND raw_webhook_payload IS NOT NULL))
);

CREATE TABLE ledger_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_id UUID UNIQUE REFERENCES payments(id),
    order_id UUID NOT NULL REFERENCES orders(id),
    entry_type VARCHAR(30) NOT NULL CHECK (entry_type IN ('SALE_REVENUE', 'REFUND')),
    amount BIGINT NOT NULL,
    balance_before BIGINT NOT NULL,
    balance_after BIGINT NOT NULL,
    description VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (order_id, entry_type),
    CHECK ((entry_type = 'SALE_REVENUE' AND payment_id IS NOT NULL AND amount > 0)
        OR (entry_type = 'REFUND' AND payment_id IS NULL AND amount < 0)),
    CHECK (balance_after = balance_before + amount AND balance_after >= 0)
);
CREATE UNIQUE INDEX ledger_chronology ON ledger_transactions (created_at DESC);

-- Serialize the store-wide balance, including the first entry when no row exists to lock.
CREATE FUNCTION append_revenue() RETURNS trigger
LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
DECLARE
    previous_time TIMESTAMPTZ;
BEGIN
    IF current_setting('transaction_isolation') <> 'read committed' THEN
        RAISE EXCEPTION 'Ledger inserts require READ COMMITTED';
    END IF;
    PERFORM pg_advisory_xact_lock(742319, 1);
    IF NEW.entry_type = 'SALE_REVENUE' THEN
        SELECT p.amount INTO STRICT NEW.amount
        FROM payments p JOIN orders o ON o.id = p.order_id
        WHERE p.id = NEW.payment_id AND o.id = NEW.order_id
          AND p.status = 'SUCCEEDED' AND o.status = 'COMPLETED';
    ELSE
        SELECT -amount INTO STRICT NEW.amount FROM ledger_transactions
        WHERE order_id = NEW.order_id AND entry_type = 'SALE_REVENUE';
    END IF;
    SELECT balance_after, created_at INTO NEW.balance_before, previous_time
    FROM ledger_transactions ORDER BY created_at DESC LIMIT 1;
    NEW.balance_before := coalesce(NEW.balance_before, 0);
    NEW.balance_after := NEW.balance_before + NEW.amount;
    NEW.created_at := greatest(clock_timestamp(), previous_time + interval '1 microsecond');
    RETURN NEW;
END;
$$;

CREATE TRIGGER ledger_append BEFORE INSERT ON ledger_transactions
    FOR EACH ROW EXECUTE FUNCTION append_revenue();

CREATE FUNCTION reject_ledger_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'FebSpace ledger is append-only';
END;
$$;

CREATE TRIGGER ledger_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON ledger_transactions
    FOR EACH STATEMENT EXECUTE FUNCTION reject_ledger_change();
