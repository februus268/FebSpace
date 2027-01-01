package com.febspace.store;

import com.febspace.common.response.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin/reviews")
@RequiredArgsConstructor
public class ReviewAdmin {
    private final JdbcTemplate db;

    @GetMapping
    public ApiResponse<List<Map<String,Object>>> list(@RequestParam(defaultValue="0") int offset) {
        Discovery.page(20, offset);
        return ApiResponse.ok("Reviews", db.queryForList("""
                SELECT r.public_id AS id,p.title,r.rating,r.body,r.shop_reply AS reply,
                       (SELECT count(*) FROM review_feedback f WHERE f.review_id=r.public_id AND f.kind='REPORT') AS reports
                FROM product_reviews r JOIN visible_reviews v USING(order_id) JOIN products p ON p.id=v.product_id
                ORDER BY reports DESC,r.updated_at DESC,r.public_id LIMIT 21 OFFSET ?
                """, offset));
    }

    public record Reply(@NotNull @Size(max=1500) String body) {}

    @PutMapping("/{id}")
    public ApiResponse<Void> reply(@PathVariable UUID id, @Valid @RequestBody Reply input) {
        if (db.update("UPDATE product_reviews SET shop_reply=nullif(?,'') WHERE public_id=?",input.body().strip(),id)==0)
            throw new IllegalArgumentException("Review unavailable.");
        return ApiResponse.ok("Reply saved.", null);
    }
}
