package com.febspace.store;

import com.febspace.common.response.ApiResponse;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class Analytics {
    private final JdbcTemplate db;

    @GetMapping("/api/v1/admin/analytics")
    @Transactional(readOnly=true)
    public ApiResponse<Map<String,Object>> dashboard(@RequestParam(defaultValue="30") int days) {
        if (days < 1 || days > 365) throw new IllegalArgumentException("Choose 1 to 365 days.");
        var totals = db.queryForMap("""
                SELECT count(*) AS "ordersCreated",
                  count(*) FILTER(WHERE status='COMPLETED') AS "ordersCompleted",
                  count(*) FILTER(WHERE status='PENDING') AS "ordersPending",
                  count(*) FILTER(WHERE status='CANCELLED') AS "ordersCancelled",
                  count(DISTINCT user_id) FILTER(WHERE status='COMPLETED') AS "uniqueBuyers"
                FROM orders WHERE created_at >= now()-? * interval '1 day'
                """, days);
        totals.putAll(db.queryForMap("""
                SELECT coalesce(sum(amount) FILTER(WHERE entry_type='SALE_REVENUE'),0) AS "sales",
                       -coalesce(sum(amount) FILTER(WHERE entry_type='REFUND'),0) AS "refunds",
                       coalesce(sum(amount),0) AS "netRevenue"
                FROM ledger_transactions WHERE created_at >= now()-? * interval '1 day'
                """, days));
        totals.putAll(db.queryForMap("""
                SELECT (SELECT count(*) FROM wishlist) AS "wishlistItems",
                       (SELECT count(*) FROM visible_reviews) AS "publishedReviews",
                       (SELECT count(*) FROM products WHERE status='PUBLISHED') AS "publishedDocuments",
                       (SELECT count(*) FROM users WHERE role='CUSTOMER' AND created_at>=now()-? * interval '1 day')
                          AS "newCustomers"
                """, days));
        totals.put("days",days);
        totals.put("topWishlist", db.queryForList("""
                SELECT p.id,p.title,count(*) AS saves FROM wishlist w JOIN products p ON p.id=w.product_id
                WHERE p.status='PUBLISHED' GROUP BY p.id ORDER BY saves DESC,p.id LIMIT 10
                """));
        totals.put("discounts", db.queryForList("""
                SELECT v.code,count(*) AS uses,sum(v.list_price-o.amount) AS savings
                FROM order_vouchers v JOIN orders o ON o.id=v.order_id
                WHERE o.status='COMPLETED' AND o.completed_at>=now()-? * interval '1 day'
                GROUP BY v.code ORDER BY uses DESC,v.code LIMIT 20
                """, days));
        return ApiResponse.ok("Store analytics",totals);
    }
}
