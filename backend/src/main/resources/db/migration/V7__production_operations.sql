CREATE TABLE admin_audit (
    id BIGSERIAL PRIMARY KEY,
    at_time TIMESTAMPTZ NOT NULL DEFAULT now(),
    actor UUID NOT NULL,
    action TEXT NOT NULL,
    target UUID,
    status INTEGER NOT NULL
);

CREATE TABLE browser_metrics (
    hour TIMESTAMPTZ NOT NULL,
    page TEXT NOT NULL,
    metric TEXT NOT NULL,
    samples BIGINT NOT NULL,
    total DOUBLE PRECISION NOT NULL,
    PRIMARY KEY (hour, page, metric)
);

ALTER TABLE delivery_jobs ADD COLUMN updated_at TIMESTAMPTZ;
CREATE FUNCTION stamp_delivery() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END $$;
CREATE TRIGGER delivery_timestamp BEFORE INSERT OR UPDATE ON delivery_jobs
    FOR EACH ROW EXECUTE FUNCTION stamp_delivery();
CREATE INDEX delivery_history ON delivery_jobs(state, updated_at DESC);
CREATE UNIQUE INDEX delivery_attempt_id ON delivery_jobs(job_id);

CREATE TABLE payment_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider_code BIGINT NOT NULL,
    reason TEXT NOT NULL,
    opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    acknowledged_at TIMESTAMPTZ,
    acknowledged_by UUID
);
CREATE UNIQUE INDEX pending_alert ON payment_alerts(provider_code) WHERE acknowledged_at IS NULL;
INSERT INTO payment_alerts(provider_code,reason)
SELECT p.payos_order_code,'PayOS lookup' FROM payment_checks c JOIN payments p ON p.id=c.payment_id
WHERE c.needs_review AND p.status <> 'SUCCEEDED';
