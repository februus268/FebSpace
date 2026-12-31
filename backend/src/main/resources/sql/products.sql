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
FROM products
CROSS JOIN (SELECT sqlc.arg(product_ids)::text AS ids, sqlc.arg(sort_key)::text AS ordering) AS options
WHERE status = 'PUBLISHED'
  AND category = COALESCE(NULLIF(sqlc.arg(category_filter)::text, ''), category)
  AND strpos(lower(title || ' ' || description), lower(sqlc.arg(search_term)::text)) > 0
  AND CASE sqlc.arg(price_filter)::text
        WHEN 'free' THEN price = 0
        WHEN 'paid' THEN price > 0
        ELSE true END
  AND (options.ids = '' OR id = ANY(string_to_array(options.ids, ',')::uuid[]))
ORDER BY CASE WHEN options.ordering = 'popular' THEN download_count END DESC,
         CASE WHEN options.ordering = 'low' THEN price END ASC,
         CASE WHEN options.ordering = 'high' THEN price END DESC,
         created_at DESC, id DESC
LIMIT sqlc.arg(page_size) OFFSET sqlc.arg(page_offset);

-- name: IncrementDownloadCount :one
UPDATE products SET download_count = download_count + 1
WHERE id = $1 RETURNING download_count;
