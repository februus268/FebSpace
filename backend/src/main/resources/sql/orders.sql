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
SELECT o.*, p.title AS product_title, p.price AS current_price, EXISTS (SELECT 1 FROM ledger_transactions l WHERE l.order_id = o.id AND l.entry_type = 'REFUND') AS refunded FROM orders o JOIN products p ON p.id = o.product_id WHERE o.id = $1;

-- name: GetPendingOrderId :one
SELECT o.id FROM orders o
JOIN products p ON p.id = o.product_id AND p.status = 'PUBLISHED'
WHERE o.user_id = $1 AND o.product_id = $2
  AND o.status = 'PENDING' AND o.expires_at > now()
FOR UPDATE OF o;

-- name: CancelUnpaidOrder :one
WITH cancelled AS (
    UPDATE orders o SET status = 'CANCELLED'
    WHERE o.id = sqlc.arg(order_id) AND o.user_id = sqlc.arg(user_id) AND o.status = 'PENDING'
      AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.order_id = o.id AND p.status = 'SUCCEEDED')
    RETURNING o.id
), failed AS (
    UPDATE payments p SET status = 'FAILED' FROM cancelled c
    WHERE p.order_id = c.id AND p.status = 'PENDING'
    RETURNING p.order_id
)
SELECT id FROM cancelled;

-- name: GetCompletedOrderByUserAndProduct :one
SELECT o.* FROM orders o JOIN users u ON u.id = o.user_id
WHERE o.user_id = $1 AND o.product_id = $2 AND o.status = 'COMPLETED' AND u.status = 'ACTIVE'
  AND NOT EXISTS (SELECT 1 FROM ledger_transactions l WHERE l.order_id = o.id AND l.entry_type = 'REFUND');

-- name: GetOrderForDelivery :one
SELECT o.* FROM orders o
WHERE o.id = $1
  AND o.status = 'COMPLETED'
  AND o.delivered_at IS NULL
  AND NOT EXISTS (
      SELECT 1 FROM ledger_transactions l
      WHERE l.order_id = o.id AND l.entry_type = 'REFUND'
  );

-- name: ListUserOrders :many
SELECT o.*, p.title AS product_title,
       EXISTS (SELECT 1 FROM ledger_transactions l
               WHERE l.order_id = o.id AND l.entry_type = 'REFUND') AS refunded
FROM orders o JOIN products p ON p.id = o.product_id
WHERE o.user_id = $1
ORDER BY o.created_at DESC, o.id DESC LIMIT $2 OFFSET $3;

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

-- name: MarkOrderDelivered :one
UPDATE orders o SET delivered_at = clock_timestamp()
WHERE o.id = $1 AND o.status = 'COMPLETED' AND o.delivered_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM ledger_transactions l WHERE l.order_id = o.id AND l.entry_type = 'REFUND')
RETURNING o.id;

-- name: GetCurrentProductOrder :one
SELECT id FROM orders
WHERE user_id = $1 AND product_id = $2
  AND status IN ('PENDING', 'COMPLETED');

-- name: GetReturnedOrder :one
SELECT o.id FROM orders o JOIN payments p ON p.order_id = o.id
WHERE o.user_id = $1 AND p.payos_order_code = $2;

-- name: TrackUserOrder :one
SELECT o.id, o.order_code, p.title AS product_title, o.amount, o.status,
       o.created_at, o.completed_at, o.delivered_at, pay.paid_at,
       EXISTS (SELECT 1 FROM ledger_transactions l
               WHERE l.order_id = o.id AND l.entry_type = 'REFUND') AS refunded
FROM orders o
JOIN products p ON p.id = o.product_id
LEFT JOIN payments pay ON pay.order_id = o.id
WHERE o.user_id = $1 AND o.order_code = $2;
