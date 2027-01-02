-- name: AdminDocuments :many
SELECT id, title, slug, category, price, status, download_count
FROM products ORDER BY updated_at DESC, id DESC LIMIT $1 OFFSET $2;

-- name: AdminCustomers :many
SELECT u.id, u.full_name, u.email, u.status, u.created_at, count(o.id)::bigint AS order_count
FROM users u LEFT JOIN orders o ON o.user_id = u.id
WHERE u.role = 'CUSTOMER' AND NOT EXISTS (SELECT 1 FROM account_security s WHERE s.user_id=u.id AND s.verified_at IS NULL)
GROUP BY u.id ORDER BY u.created_at DESC, u.id DESC LIMIT $1 OFFSET $2;

-- name: AdminOrders :many
SELECT o.id, o.order_code, o.created_at, u.email, p.title, o.amount, o.status,
       pay.payos_order_code, pay.transaction_ref, pay.status AS payment_status,
       EXISTS (SELECT 1 FROM ledger_transactions l WHERE l.order_id = o.id AND l.entry_type = 'REFUND') AS refunded
FROM orders o JOIN users u ON o.user_id = u.id JOIN products p ON o.product_id = p.id
LEFT JOIN payments pay ON pay.order_id = o.id
ORDER BY o.created_at DESC, o.id DESC LIMIT $1 OFFSET $2;

-- name: AdminLedger :many
SELECT l.id, l.entry_type, l.amount, l.balance_before, l.balance_after, l.description,
       l.created_at, o.order_code
FROM ledger_transactions l JOIN orders o ON l.order_id = o.id
ORDER BY l.created_at DESC LIMIT $1 OFFSET $2;

-- name: AdminRevenue :many
SELECT (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS sale_day,
       sum(amount)::bigint AS net,
       count(*) FILTER (WHERE entry_type = 'SALE_REVENUE')::bigint AS sales,
       count(*) FILTER (WHERE entry_type = 'REFUND')::bigint AS refunds
FROM ledger_transactions WHERE created_at >= sqlc.arg(start_at) AND created_at < sqlc.arg(end_at)
GROUP BY 1 ORDER BY 1;

-- name: AdminTopDocuments :many
SELECT p.id, p.title, sum(l.amount)::bigint AS net
FROM ledger_transactions l JOIN orders o ON l.order_id = o.id JOIN products p ON o.product_id = p.id
WHERE l.created_at >= sqlc.arg(start_at) AND l.created_at < sqlc.arg(end_at)
GROUP BY p.id, p.title HAVING sum(l.amount) > 0
ORDER BY net DESC, p.id LIMIT 5;
