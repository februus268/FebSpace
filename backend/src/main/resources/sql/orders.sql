-- name: CreateOrder :one
INSERT INTO orders (order_code, user_id, product_id, amount, status, expires_at, completed_at)
SELECT sqlc.arg(order_code)::varchar, u.id, p.id, p.price,
       CASE WHEN p.price = 0 THEN 'COMPLETED' ELSE 'PENDING' END,
       CASE WHEN p.price > 0 THEN now() + interval '15 minutes' END,
       CASE WHEN p.price = 0 THEN now() END
FROM users u CROSS JOIN products p
WHERE u.id = sqlc.arg(user_id) AND u.status = 'ACTIVE'
  AND p.id = sqlc.arg(product_id) AND p.status = 'PUBLISHED'
ON CONFLICT (user_id, product_id) WHERE status IN ('PENDING', 'COMPLETED') DO NOTHING
RETURNING *;

-- name: GetOrderById :one
SELECT * FROM orders WHERE id = $1;

-- name: GetCompletedOrderByUserAndProduct :one
SELECT o.* FROM orders o JOIN users u ON u.id = o.user_id
WHERE o.user_id = $1 AND o.product_id = $2 AND o.status = 'COMPLETED' AND u.status = 'ACTIVE'
  AND NOT EXISTS (SELECT 1 FROM ledger_transactions l WHERE l.order_id = o.id AND l.entry_type = 'REFUND');

-- name: ListUserOrders :many
SELECT * FROM orders WHERE user_id = $1
ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3;

-- name: CompleteOrder :one
UPDATE orders o SET status = 'COMPLETED', completed_at = now()
FROM payments p
WHERE o.id = sqlc.arg(order_id) AND o.status = 'PENDING'
  AND p.order_id = o.id AND p.status = 'SUCCEEDED' AND p.paid_at < o.expires_at
RETURNING o.*;

-- name: CancelExpiredOrders :many
WITH cancelled AS (
    UPDATE orders o SET status = 'CANCELLED'
    WHERE o.status = 'PENDING' AND o.expires_at <= now()
      AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.order_id = o.id AND p.status = 'SUCCEEDED')
    RETURNING o.id
), failed AS (
    UPDATE payments p SET status = 'FAILED' FROM cancelled c
    WHERE p.order_id = c.id AND p.status = 'PENDING'
    RETURNING p.order_id
)
SELECT id FROM cancelled;
