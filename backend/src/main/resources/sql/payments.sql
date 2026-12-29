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
