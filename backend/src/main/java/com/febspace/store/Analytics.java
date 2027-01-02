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
                       (SELECT count(*) FROM users WHERE role='CUSTOMER' AND NOT EXISTS (SELECT 1 FROM account_security s WHERE s.user_id=users.id AND s.verified_at IS NULL) AND created_at>=now()-? * interval '1 day')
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
        totals.put("funnel", db.queryForMap("""
                WITH views AS (
                    SELECT buyer,product,min(happened_at) AS start_time FROM shopping_steps
                    WHERE stage='view' AND happened_at>=now()-? * interval '1 day' GROUP BY buyer,product
                ), steps AS (
                    SELECT v.*, (SELECT min(happened_at) FROM shopping_steps
                        WHERE buyer=v.buyer AND product=v.product AND stage='checkout'
                        AND happened_at>=v.start_time) AS checkout FROM views v
                )
                SELECT count(*) AS viewed,count(checkout) AS checkout,
                    count(*) FILTER(WHERE EXISTS(SELECT 1 FROM orders o WHERE o.product_id=s.product
                        AND o.user_id=s.buyer AND o.created_at>=s.checkout)) AS ordered,
                    count(*) FILTER(WHERE EXISTS(SELECT 1 FROM orders o WHERE o.product_id=s.product
                        AND o.user_id=s.buyer AND o.created_at>=s.checkout AND o.status='COMPLETED'
                        AND NOT EXISTS(SELECT 1 FROM ledger_transactions WHERE order_id=o.id AND entry_type='REFUND'))) AS completed
                FROM steps s
                """,days));
        totals.put("leaders",db.queryForList("""
                SELECT p.title,sum(l.amount) AS revenue,count(*) FILTER(WHERE l.entry_type='SALE_REVENUE') AS sales
                FROM ledger_transactions l JOIN orders o ON l.order_id=o.id JOIN products p ON o.product_id=p.id
                WHERE l.created_at>=now()-? * interval '1 day' GROUP BY p.id ORDER BY revenue DESC,p.id LIMIT 10
                """,days));
        totals.put("daily",db.queryForList("""
                SELECT (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS day,sum(amount) AS revenue
                FROM ledger_transactions WHERE created_at>=now()-? * interval '1 day' GROUP BY day ORDER BY day
                """,days));
        return ApiResponse.ok("Store analytics",totals);
    }
}
