package com.febspace.common.operations;

import com.febspace.common.response.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequiredArgsConstructor
public class ReliabilityController {
    private final JdbcTemplate db;
    private final RequestLimits limits;
    private final MailDelivery mail;

    public record Sample(@NotNull @Pattern(regexp="home|shop|product|account|checkout|auth|other") String page,
            @NotNull @Pattern(regexp="LCP|INP|CLS|TTFB|FCP|JS_ERROR|REJECTION|RENDER_ERROR") String metric,
            @NotNull @DecimalMin("0") @DecimalMax("120000") Double value) {}

    @PostMapping("/api/v1/telemetry")
    public ApiResponse<Void> collect(@Valid @RequestBody Sample sample,
            @RequestHeader(value="X-FebSpace-Client", defaultValue="unknown") String client) {
        limits.check("telemetry", client, 120, 60);
        db.update("""
                INSERT INTO browser_metrics(hour,page,metric,samples,total)
                VALUES(date_trunc('hour',now()),?,?,1,?)
                ON CONFLICT(hour,page,metric) DO UPDATE
                SET samples=browser_metrics.samples+1,total=browser_metrics.total+excluded.total
                """, sample.page(), sample.metric(), sample.value());
        return ApiResponse.ok("Recorded", null);
    }

    private static final String BASE = "/api/v1/admin/operations";
    private static final String JOBS = """
            SELECT j.job_id AS id, o.order_code AS code, j.state, j.attempts,
                   COALESCE(j.updated_at,o.delivered_at,o.completed_at) AS stamp,
                   CASE WHEN j.state='WAITING' THEN j.next_attempt END AS due
            FROM delivery_jobs j JOIN orders o ON j.order_id=o.id
            """;

    @GetMapping(BASE + "/{section}")
    public ApiResponse<List<Map<String,Object>>> rows(@PathVariable String section,
            @RequestParam(defaultValue="0") int offset) {
        if (offset < 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        String sql = switch (section) {
            case "emails" -> JOBS + " ORDER BY stamp DESC,j.job_id";
            case "failed" -> JOBS + " WHERE j.state='FAILED' ORDER BY stamp DESC,j.job_id";
            case "audit" -> "SELECT id,at_time AS stamp,actor,action,target,status FROM admin_audit ORDER BY id DESC";
            case "alerts" -> """
                    SELECT a.id, a.provider_code AS provider, a.reason, a.opened_at AS stamp,
                        o.order_code AS code,p.status,p.amount,a.acknowledged_at AS acknowledged
                    FROM payment_alerts a LEFT JOIN payments p ON p.payos_order_code=a.provider_code
                    LEFT JOIN orders o ON o.id=p.order_id
                    ORDER BY (a.acknowledged_at IS NULL) DESC,a.opened_at DESC,a.id
                    """;
            case "browser" -> """
                    SELECT page,metric,sum(samples) AS samples,sum(total)/sum(samples) AS mean
                    FROM browser_metrics WHERE hour>=date_trunc('hour',now())-interval '23 hours'
                    GROUP BY page,metric ORDER BY page,metric
                    """;
            default -> throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        };
        return ApiResponse.ok("Operations", db.queryForList(sql + " LIMIT 21 OFFSET ?", offset));
    }

    @PostMapping(BASE + "/retry/{id}")
    public ApiResponse<Void> retry(@PathVariable UUID id, @AuthenticationPrincipal Jwt admin) {
        if (!mail.configured()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        limits.check("admin-retry",admin.getSubject(),30,60);
        int changed = db.update("""
                UPDATE delivery_jobs j SET state='WAITING',attempts=0,next_attempt=now(),job_id=gen_random_uuid()
                FROM orders o JOIN users u ON o.user_id=u.id
                WHERE j.job_id=? AND j.order_id=o.id AND j.state='FAILED' AND o.status='COMPLETED'
                  AND u.status='ACTIVE' AND u.role='CUSTOMER'
                  AND NOT EXISTS(SELECT 1 FROM ledger_transactions WHERE order_id=o.id AND entry_type='REFUND')
                """, id);
        if (changed == 0) throw new ResponseStatusException(HttpStatus.CONFLICT);
        return ApiResponse.ok("Queued", null);
    }

    @PostMapping(BASE + "/acknowledge/{id}")
    public ApiResponse<Void> acknowledge(@PathVariable UUID id, @AuthenticationPrincipal Jwt admin) {
        int changed = db.update("""
                UPDATE payment_alerts SET acknowledged_by=?,acknowledged_at=now()
                WHERE id=? AND acknowledged_at IS NULL
                """, UUID.fromString(admin.getSubject()),id);
        if (changed == 0) throw new ResponseStatusException(HttpStatus.CONFLICT);
        return ApiResponse.ok("Acknowledged", null);
    }
}
