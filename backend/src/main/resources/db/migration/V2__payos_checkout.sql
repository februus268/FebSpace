-- Keep order codes within the safe integer range accepted by payOS.
CREATE SEQUENCE payos_order_codes AS bigint MINVALUE 1000000000000 MAXVALUE 9007199254740991;
SELECT setval('payos_order_codes', greatest(
    (extract(epoch FROM clock_timestamp()) * 1000)::bigint,
    (SELECT coalesce(max(payos_order_code), 0) FROM payments)
));

CREATE TABLE payment_links (
    payment_id UUID PRIMARY KEY REFERENCES payments(id),
    checkout_url TEXT NOT NULL,
    qr_code TEXT
);
