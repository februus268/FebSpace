package com.febspace.store;

import com.febspace.common.response.ApiResponse;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriUtils;

@RestController
@RequestMapping("/api/v1/products")
@RequiredArgsConstructor
public class Discovery {
    private final JdbcTemplate db;
    @Value("${febspace.security.oauth2-redirect-uri}")
    private String callback;

    static final String CARDS = """
            SELECT p.id,p.title,p.slug,p.description,p.category,p.price,
                   p.cover_image_url AS "coverImageUrl",p.preview_url AS "previewUrl",
                   p.download_count AS "downloadCount",p.created_at AS "createdAt",p.updated_at AS "updatedAt"
            FROM products p
            """;

    static void page(int limit, int offset) {
        if (limit < 1 || limit > 100 || offset < 0) throw new IllegalArgumentException("Invalid pagination.");
    }

    static void requirePublished(JdbcTemplate db, UUID id) {
        if (db.queryForList("SELECT id FROM products WHERE id=? AND status='PUBLISHED'", id).isEmpty())
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Document not found.");
    }

    @GetMapping("/{id}/related")
    public ApiResponse<List<Map<String,Object>>> related(@PathVariable UUID id,
            @RequestParam(defaultValue="4") int limit) {
        page(limit, 0);
        requirePublished(db, id);
        return ApiResponse.ok("Related documents", db.queryForList(CARDS + """
                JOIN products source ON source.category=p.category
                WHERE source.id=? AND source.status='PUBLISHED' AND p.id<>source.id AND p.status='PUBLISHED'
                ORDER BY p.download_count DESC,p.created_at DESC,p.id LIMIT ?
                """, id, limit));
    }

    private Map<String,Object> ratings(UUID id) {
        return db.queryForMap("""
                SELECT count(*) AS "reviewCount",round(avg(rating),2) AS "ratingValue"
                FROM visible_reviews WHERE product_id=?
                """, id);
    }

    @GetMapping("/{id}/reviews")
    public ApiResponse<Map<String,Object>> reviews(@PathVariable UUID id,
            @RequestParam(defaultValue="20") int limit, @RequestParam(defaultValue="0") int offset,
            @RequestParam(defaultValue="0") int stars) {
        if (stars < 0 || stars > 5) throw new IllegalArgumentException("Invalid rating.");
        page(limit, offset);
        requirePublished(db, id);
        var report = ratings(id);
        report.put("items", db.queryForList("""
                SELECT r.public_id AS id,v.rating,v.body,v.updated_at AS "updatedAt",r.shop_reply AS reply,
                       (SELECT count(*) FROM review_feedback f WHERE f.review_id=r.public_id AND f.kind='HELPFUL') AS helpful
                FROM visible_reviews v JOIN product_reviews r USING(order_id)
                WHERE v.product_id=? AND (?=0 OR v.rating=?) ORDER BY v.updated_at DESC,order_id LIMIT ? OFFSET ?
                """, id, stars, stars, limit, offset));
        report.put("distribution", db.queryForList("""
                SELECT rating,count(*) AS total FROM visible_reviews WHERE product_id=? GROUP BY rating
                """, id));
        report.put("format", db.queryForObject("""
                SELECT CASE WHEN lower(storage_key) LIKE '%.pdf' THEN 'PDF'
                            WHEN lower(storage_key) LIKE '%.zip' THEN 'ZIP'
                            WHEN lower(storage_key) LIKE '%.fig' THEN 'FIG' END
                FROM products WHERE id=?
                """, String.class, id));
        return ApiResponse.ok("Verified reviews", report);
    }

    private String canonical(String slug) {
        return URI.create(callback).resolve("/product") + "?slug=" + UriUtils.encode(slug, StandardCharsets.UTF_8);
    }

    @GetMapping("/seo/index")
    public ApiResponse<List<Map<String,Object>>> index(@RequestParam(defaultValue="100") int limit,
            @RequestParam(defaultValue="0") int offset) {
        page(limit, offset);
        var rows = db.queryForList("""
                SELECT slug,updated_at AS "lastModified" FROM products
                WHERE status='PUBLISHED' ORDER BY id LIMIT ? OFFSET ?
                """, limit, offset);
        rows.forEach(row -> row.put("url", canonical((String) row.get("slug"))));
        return ApiResponse.ok("Published sitemap entries", rows);
    }

    @GetMapping("/{id}/seo")
    public ApiResponse<Map<String,Object>> seo(@PathVariable UUID id) {
        var row = db.queryForList("""
                SELECT title,slug,description,price,cover_image_url FROM products WHERE id=? AND status='PUBLISHED'
                """, id).stream().findFirst().orElseThrow(() ->
                        new ResponseStatusException(HttpStatus.NOT_FOUND, "Document not found."));
        String url = canonical((String) row.get("slug"));
        var product = new LinkedHashMap<String,Object>();
        product.put("@context", "https://schema.org");
        product.put("@type", "Product");
        product.put("name", row.get("title"));
        product.put("description", row.get("description"));
        product.put("url", url);
        if (row.get("cover_image_url") != null) product.put("image", row.get("cover_image_url"));
        product.put("offers", Map.of("@type","Offer","price",row.get("price"),"priceCurrency","VND",
                "availability","https://schema.org/InStock","url",url));
        var stats = ratings(id);
        if (stats.get("ratingValue") != null) {
            stats.put("@type","AggregateRating");
            product.put("aggregateRating", stats);
        }
        return ApiResponse.ok("Product metadata", Map.of("canonical",url,"title",row.get("title")+" — FebSpace",
                "description",row.get("description"),"jsonLd",product));
    }
}
