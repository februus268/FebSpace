-- Remove only incomplete local registrations with no purchase history.
DELETE FROM users u USING account_security s
WHERE s.user_id=u.id AND s.verified_at IS NULL AND u.provider='LOCAL'
AND u.role='CUSTOMER' AND u.status='ACTIVE'
AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.user_id=u.id);

CREATE TABLE product_versions (
    product_id UUID REFERENCES products(id) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    storage_key TEXT NOT NULL,
    published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY(product_id, version)
);
INSERT INTO product_versions SELECT id,1,storage_key,updated_at FROM products
WHERE status IN ('PUBLISHED','ARCHIVED') OR EXISTS (SELECT 1 FROM orders WHERE product_id=products.id AND status='COMPLETED');

CREATE TABLE bundle_items (
    bundle_id UUID REFERENCES products(id) ON DELETE CASCADE,
    product_id UUID REFERENCES products(id),
    PRIMARY KEY(bundle_id,product_id),
    CHECK (bundle_id<>product_id)
);
CREATE FUNCTION record_product_version() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
DECLARE last_version product_versions%ROWTYPE;
BEGIN
    IF EXISTS (SELECT 1 FROM bundle_items WHERE bundle_id=NEW.id) THEN
        IF TG_OP='UPDATE' AND NEW.storage_key<>OLD.storage_key THEN
            RAISE EXCEPTION 'A bundle cannot be replaced by a document';
        END IF;
        RETURN NEW;
    END IF;
    IF NEW.status='PUBLISHED' THEN
        SELECT * INTO last_version FROM product_versions WHERE product_id=NEW.id ORDER BY version DESC LIMIT 1;
        IF last_version.storage_key IS DISTINCT FROM NEW.storage_key THEN
            INSERT INTO product_versions(product_id,version,storage_key)
            VALUES(NEW.id,coalesce(last_version.version,0)+1,NEW.storage_key);
        END IF;
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER publish_version AFTER INSERT OR UPDATE OF storage_key,status ON products
FOR EACH ROW EXECUTE FUNCTION record_product_version();

CREATE TABLE growth_accounts (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    code UUID UNIQUE NOT NULL DEFAULT gen_random_uuid(),
    unsubscribe_key UUID UNIQUE NOT NULL DEFAULT gen_random_uuid(),
    marketing BOOLEAN NOT NULL DEFAULT false,
    reminders BOOLEAN NOT NULL DEFAULT false,
    consent_updated TIMESTAMPTZ NOT NULL DEFAULT now(),
    clicks BIGINT NOT NULL DEFAULT 0
);
CREATE TABLE order_sources (
    order_id UUID PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
    partner UUID NOT NULL REFERENCES users(id)
);
CREATE INDEX partner_orders ON order_sources(partner);
CREATE VIEW partner_conversions AS
SELECT s.*,o.amount,o.user_id,o.order_code,o.completed_at
FROM order_sources s JOIN orders o ON o.id=s.order_id
WHERE o.status='COMPLETED' AND o.amount>0 AND o.user_id<>s.partner
AND NOT EXISTS(SELECT 1 FROM ledger_transactions l WHERE l.order_id=o.id AND l.entry_type='REFUND');

CREATE TABLE shopping_steps (
    buyer UUID REFERENCES users(id) ON DELETE CASCADE,
    product UUID REFERENCES products(id) ON DELETE CASCADE,
    stage VARCHAR(10) CHECK(stage IN ('view','checkout')),
    happened_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX shopping_time ON shopping_steps(happened_at);
CREATE INDEX shopping_lookup ON shopping_steps(buyer,product,stage,happened_at);

CREATE TABLE campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE outreach (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    campaign UUID REFERENCES campaigns(id),
    reminder UUID UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
    state TEXT NOT NULL DEFAULT 'WAITING' CHECK(state IN ('WAITING','SENDING','SENT','FAILED','SKIPPED')),
    attempts INTEGER NOT NULL DEFAULT 0,
    due TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(recipient,campaign),
    CHECK((campaign IS NULL)<>(reminder IS NULL))
);
CREATE INDEX outreach_ready ON outreach(due) WHERE state IN ('WAITING','SENDING');
