-- name: CreateProduct :one
INSERT INTO products (title, slug, description, category, price, cover_image_url, preview_url, storage_key, status)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
RETURNING *;

-- name: UpdateProduct :one
UPDATE products SET title = $1, slug = $2, description = $3, category = $4, price = $5,
    cover_image_url = $6, preview_url = $7, storage_key = $8, status = $9, updated_at = now()
WHERE id = $10 RETURNING *;

-- name: GetProductBySlug :one
SELECT id, title, slug, description, category, price, cover_image_url, preview_url,
       download_count, created_at, updated_at
FROM products WHERE slug = $1 AND status = 'PUBLISHED';

-- name: GetProductById :one
SELECT * FROM products WHERE id = $1;

-- name: ListPublishedProducts :many
SELECT id, title, slug, description, category, price, cover_image_url, preview_url,
       download_count, created_at, updated_at
FROM products WHERE status = 'PUBLISHED'
ORDER BY created_at DESC, id DESC LIMIT $1 OFFSET $2;

-- name: IncrementDownloadCount :one
UPDATE products SET download_count = download_count + 1
WHERE id = $1 RETURNING download_count;
