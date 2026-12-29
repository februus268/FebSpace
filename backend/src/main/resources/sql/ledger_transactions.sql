-- name: CreateLedgerEntry :one
INSERT INTO ledger_transactions (payment_id, order_id, entry_type, description)
VALUES ($1, $2, $3, $4)
ON CONFLICT (order_id, entry_type) DO NOTHING
RETURNING *;

-- name: GetLatestLedgerBalance :one
SELECT coalesce((SELECT balance_after FROM ledger_transactions ORDER BY created_at DESC LIMIT 1), 0)::bigint AS balance;

-- name: ListLedgerTransactions :many
SELECT * FROM ledger_transactions ORDER BY created_at DESC LIMIT $1 OFFSET $2;
