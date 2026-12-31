-- name: CreatePayment :one
INSERT INTO payments (payos_order_code, order_id, amount)
SELECT sqlc.arg(payos_order_code)::bigint, o.id, o.amount
FROM orders o
WHERE o.id = sqlc.arg(order_id) AND o.amount > 0 AND o.status = 'PENDING' AND o.expires_at > now()
FOR UPDATE OF o
ON CONFLICT (order_id) DO NOTHING
RETURNING *;

-- name: GetPaymentByPayosOrderCode :one
SELECT * FROM payments WHERE payos_order_code = $1;

-- name: GetPaymentByTransactionRef :one
SELECT * FROM payments WHERE transaction_ref = $1;

-- name: MarkPaymentSucceeded :one
WITH eligible AS (
    SELECT o.id FROM orders o JOIN payments p ON p.order_id = o.id
    WHERE p.payos_order_code = sqlc.arg(payos_order_code) AND p.amount = sqlc.arg(amount)
      AND p.status = 'PENDING' AND o.status = 'PENDING' AND o.expires_at > now()
    FOR UPDATE OF o
)
UPDATE payments p SET status = 'SUCCEEDED', paid_at = now(),
    transaction_ref = sqlc.arg(transaction_ref), raw_webhook_payload = sqlc.arg(raw_webhook_payload)
FROM eligible e WHERE p.order_id = e.id AND p.status = 'PENDING'
RETURNING p.*;

-- name: NextPayosOrderCode :one
SELECT nextval('payos_order_codes')::bigint AS next_code;

-- name: GetOrderPayment :one
SELECT p.id, p.payos_order_code, p.status, l.checkout_url, l.qr_code
FROM payments p LEFT JOIN payment_links l ON l.payment_id = p.id
WHERE p.order_id = $1;

-- name: SavePaymentLink :exec
INSERT INTO payment_links (payment_id, checkout_url, qr_code)
VALUES ($1, $2, $3)
ON CONFLICT (payment_id) DO UPDATE SET qr_code = excluded.qr_code
WHERE payment_links.qr_code IS NULL AND payment_links.checkout_url = excluded.checkout_url;
