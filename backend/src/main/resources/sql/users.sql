-- name: CreateUser :one
INSERT INTO users (email, password_hash, full_name)
VALUES (lower(btrim(sqlc.arg(email)::text)), sqlc.arg(password_hash), sqlc.arg(full_name))
RETURNING id, email, full_name, role, status, created_at, updated_at;

-- name: GetUserByEmail :one
SELECT * FROM users WHERE email = lower(btrim(sqlc.arg(email)::text));

-- name: GetUserById :one
SELECT id, email, full_name, role, status, created_at, updated_at, provider
FROM users WHERE id = $1;

-- name: UpsertOAuthUser :one
INSERT INTO users (email, password_hash, full_name, provider, provider_id, avatar_url)
VALUES (
    lower(btrim(sqlc.arg(email)::text)),
    NULL,
    sqlc.arg(full_name),
    sqlc.arg(provider),
    sqlc.arg(provider_id),
    sqlc.arg(avatar_url)
)
ON CONFLICT (provider, provider_id) DO UPDATE
SET email = EXCLUDED.email,
    full_name = EXCLUDED.full_name,
    avatar_url = EXCLUDED.avatar_url,
    updated_at = now()
RETURNING id, email, full_name, role, status, provider, provider_id, avatar_url, created_at, updated_at;
