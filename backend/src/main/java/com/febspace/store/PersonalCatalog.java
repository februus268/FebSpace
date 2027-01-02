package com.febspace.store;

import com.febspace.common.operations.RequestLimits;
import com.febspace.common.response.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/me")
@PreAuthorize("hasRole('CUSTOMER')")
@RequiredArgsConstructor
public class PersonalCatalog {
    private final JdbcTemplate db;
    private final RequestLimits limits;

    private UUID customer(Jwt jwt) {
        UUID id = UUID.fromString(jwt.getSubject());
        if (db.queryForList("SELECT id FROM users WHERE id=? AND status='ACTIVE' AND role='CUSTOMER'", id).isEmpty())
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Active customer account required.");
        return id;
    }

    @GetMapping("/library")
    public ApiResponse<List<Map<String,Object>>> library(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue="20") int limit, @RequestParam(defaultValue="0") int offset,
            @RequestParam(defaultValue="") String q) {
        Discovery.page(limit, offset);
        if (q.length() > 200) throw new IllegalArgumentException("Search too long.");
        return ApiResponse.ok("Library", db.queryForList("""
                SELECT o.id AS "orderId", p.title, p.slug, p.status, p.updated_at AS "updatedAt",
                       CASE WHEN lower(p.storage_key) LIKE '%.pdf' THEN 'PDF'
                            WHEN lower(p.storage_key) LIKE '%.zip' THEN 'ZIP'
                            WHEN lower(p.storage_key) LIKE '%.fig' THEN 'FIG' END AS format
                FROM orders o JOIN products p ON p.id=o.product_id
                WHERE o.user_id=? AND o.status='COMPLETED' AND strpos(lower(p.title),lower(?))>0
                AND NOT EXISTS (SELECT 1 FROM ledger_transactions l WHERE l.order_id=o.id AND l.entry_type='REFUND')
                ORDER BY o.completed_at DESC,o.id LIMIT ? OFFSET ?
                """, customer(jwt), q.strip(), limit, offset));
    }

    @GetMapping("/reviews/{id}")
    public ApiResponse<Map<String,Object>> myReview(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return ApiResponse.ok("Your review", db.queryForList("""
                SELECT r.public_id AS id,r.rating,r.body FROM product_reviews r JOIN orders o ON o.id=r.order_id
                JOIN visible_reviews v ON v.order_id=o.id WHERE o.user_id=? AND o.product_id=?
                """, customer(jwt), id).stream().findFirst().orElse(null));
    }

    @PutMapping("/feedback/{id}/{kind}")
    public ApiResponse<Void> feedback(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
            @PathVariable String kind) {
        UUID user = customer(jwt);
        if (!List.of("HELPFUL", "REPORT").contains(kind)) throw new IllegalArgumentException("Invalid feedback.");
        limits.check("feedback", jwt.getSubject(), 30, 60);
        db.update("""
                INSERT INTO review_feedback(review_id,user_id,kind)
                SELECT r.public_id,?,? FROM product_reviews r JOIN visible_reviews v USING(order_id)
                JOIN orders o ON r.order_id=o.id WHERE r.public_id=? AND o.user_id<>?
                ON CONFLICT DO NOTHING
                """, user, kind, id, user);
        return ApiResponse.ok("Feedback received.", null);
    }

    @GetMapping("/wishlist")
    public ApiResponse<List<Map<String,Object>>> wishlist(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue="20") int limit, @RequestParam(defaultValue="0") int offset) {
        Discovery.page(limit, offset);
        return ApiResponse.ok("Wishlist", db.queryForList(Discovery.CARDS + """
                JOIN wishlist w ON p.id=w.product_id WHERE w.user_id=? AND p.status='PUBLISHED'
                ORDER BY w.added_at DESC, p.id LIMIT ? OFFSET ?
                """, customer(jwt), limit, offset));
    }

    @PutMapping("/wishlist/{id}")
    public ApiResponse<Void> save(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        UUID user = customer(jwt);
        limits.check("wishlist", jwt.getSubject(), 60, 60);
        Discovery.requirePublished(db, id);
        db.update("INSERT INTO wishlist(user_id,product_id) VALUES (?,?) ON CONFLICT DO NOTHING", user, id);
        return ApiResponse.ok("Saved.", null);
    }

    @DeleteMapping("/wishlist/{id}")
    public ApiResponse<Void> remove(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        db.update("DELETE FROM wishlist WHERE user_id=? AND product_id=?", customer(jwt), id);
        return ApiResponse.ok("Removed.", null);
    }

    @GetMapping("/recent")
    public ApiResponse<List<Map<String,Object>>> recent(@AuthenticationPrincipal Jwt jwt) {
        return ApiResponse.ok("Recently viewed", db.queryForList(Discovery.CARDS + """
                JOIN recent_views v ON p.id=v.product_id WHERE v.user_id=? AND p.status='PUBLISHED'
                ORDER BY v.viewed_at DESC, p.id LIMIT 20
                """, customer(jwt)));
    }

    @PutMapping("/recent/{id}")
    @Transactional
    public ApiResponse<Void> viewed(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        UUID user = customer(jwt);
        limits.check("views", jwt.getSubject(), 120, 60);
        Discovery.requirePublished(db, id);
        db.update("INSERT INTO shopping_steps(buyer,product,stage) VALUES(?,?,'view')",user,id);
        // Serialize pruning across tabs for this customer.
        db.queryForObject("SELECT id FROM users WHERE id=? FOR UPDATE", UUID.class, user);
        db.update("""
                INSERT INTO recent_views(user_id,product_id) VALUES(?,?)
                ON CONFLICT(user_id,product_id) DO UPDATE SET viewed_at=clock_timestamp()
                """, user, id);
        db.update("""
                DELETE FROM recent_views WHERE user_id=? AND product_id IN (
                  SELECT product_id FROM recent_views WHERE user_id=? ORDER BY viewed_at DESC, product_id OFFSET 20)
                """, user, user);
        return ApiResponse.ok("View recorded.", null);
    }

    @DeleteMapping("/recent")
    public ApiResponse<Void> clear(@AuthenticationPrincipal Jwt jwt) {
        db.update("DELETE FROM recent_views WHERE user_id=?", customer(jwt));
        return ApiResponse.ok("History cleared.", null);
    }

    public record Review(@NotNull @Min(1) @Max(5) Integer rating, @NotBlank @Size(max=1500) String body) {}

    @PutMapping("/reviews/{id}")
    public ApiResponse<Void> review(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
            @Valid @RequestBody Review review) {
        UUID user = customer(jwt);
        limits.check("reviews", jwt.getSubject(), 10, 60);
        int rows = db.update("""
                INSERT INTO product_reviews(order_id,rating,body)
                SELECT o.id,?,? FROM orders o JOIN products p ON o.product_id=p.id
                WHERE o.user_id=? AND o.product_id=? AND o.status='COMPLETED' AND p.status='PUBLISHED'
                  AND NOT EXISTS(SELECT 1 FROM ledger_transactions WHERE order_id=o.id AND entry_type='REFUND')
                ON CONFLICT(order_id) DO UPDATE SET rating=excluded.rating, body=excluded.body, updated_at=clock_timestamp()
                """, review.rating(), review.body().strip(), user, id);
        if (rows == 0) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "A completed purchase is required.");
        return ApiResponse.ok("Review saved.", null);
    }

    @DeleteMapping("/reviews/{id}")
    public ApiResponse<Void> deleteReview(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        db.update("""
                DELETE FROM product_reviews r USING orders o
                WHERE r.order_id=o.id AND o.user_id=? AND o.product_id=?
                """, customer(jwt), id);
        return ApiResponse.ok("Review removed.", null);
    }
}
