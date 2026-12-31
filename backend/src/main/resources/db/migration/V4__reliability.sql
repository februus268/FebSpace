-- Accounts created before this rollout retain their existing access.
CREATE TABLE account_security (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    verified_at TIMESTAMPTZ,
    session_version BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE account_links (
    digest VARCHAR(64) PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    purpose VARCHAR(12) NOT NULL CHECK (purpose IN ('verify','reset')),
    expires_at TIMESTAMPTZ NOT NULL,
    UNIQUE (user_id, purpose)
);
CREATE INDEX account_links_expiry ON account_links(expires_at);

CREATE TABLE request_limits (
    bucket VARCHAR(64) PRIMARY KEY,
    hits INTEGER NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX request_limits_expiry ON request_limits(expires_at);

CREATE TABLE delivery_jobs (
    order_id UUID PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
    job_id UUID NOT NULL DEFAULT gen_random_uuid(),
    attempts INTEGER NOT NULL DEFAULT 0,
    next_attempt TIMESTAMPTZ NOT NULL DEFAULT now(),
    state VARCHAR(12) NOT NULL DEFAULT 'WAITING'
        CHECK (state IN ('WAITING','SENDING','SENT','FAILED','SKIPPED'))
);
CREATE INDEX delivery_ready ON delivery_jobs(next_attempt) WHERE state IN ('WAITING','SENDING');

-- Do not replay past purchases during deployment.
CREATE FUNCTION queue_order_delivery() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
BEGIN
    INSERT INTO delivery_jobs(order_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
    RETURN NEW;
END $$;
CREATE TRIGGER enqueue_delivery AFTER INSERT OR UPDATE OF status ON orders
    FOR EACH ROW WHEN (NEW.status = 'COMPLETED') EXECUTE FUNCTION queue_order_delivery();

CREATE TABLE operations_metrics (
    hour TIMESTAMPTZ NOT NULL,
    event VARCHAR(48) NOT NULL,
    occurrences BIGINT NOT NULL DEFAULT 1,
    PRIMARY KEY(hour, event)
);
CREATE TABLE payment_checks (
    payment_id UUID PRIMARY KEY REFERENCES payments(id) ON DELETE CASCADE,
    next_check TIMESTAMPTZ NOT NULL,
    needs_review BOOLEAN NOT NULL DEFAULT false
);
