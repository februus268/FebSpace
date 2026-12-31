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
