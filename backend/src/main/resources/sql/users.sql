-- name: CreateUser :one
INSERT INTO users (email, password_hash, full_name)
VALUES (lower(btrim(sqlc.arg(email)::text)), sqlc.arg(password_hash), sqlc.arg(full_name))
RETURNING id, email, full_name, role, status, created_at, updated_at;

-- name: GetUserByEmail :one
SELECT * FROM users WHERE email = lower(btrim(sqlc.arg(email)::text));

-- name: GetUserById :one
SELECT id, email, full_name, role, status, created_at, updated_at
FROM users WHERE id = $1;
