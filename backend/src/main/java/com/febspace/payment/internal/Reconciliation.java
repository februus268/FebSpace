package com.febspace.payment.internal;

import com.febspace.common.operations.Operations;
import java.sql.SQLException;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class Reconciliation {
    private final PayOSGateway gateway;
    private final PaymentService payments;
    private final Operations operations;
    private final JdbcTemplate db;

    public void check(long code, long amount) throws SQLException {
        try {
            var paid = gateway.paidTransaction(code, amount);
            if (paid != null) {
                payments.acceptWebhook(paid, "{\"source\":\"payos-lookup\"}");
            }
        } catch (SQLException error) {
            if ("23505".equals(error.getSQLState())) operations.alert(code, "Duplicate reference");
            throw error;
        } catch (ResponseStatusException error) {
            if (error.getStatusCode() == HttpStatus.CONFLICT) {
                db.update("""
                    INSERT INTO payment_checks(payment_id,next_check,needs_review)
                    SELECT id,now(),true FROM payments WHERE payos_order_code=?
                    ON CONFLICT(payment_id) DO UPDATE SET needs_review=true
                    """, code);
                operations.alert(code, "PayOS lookup");
            }
            throw error;
        }
    }

    private record Candidate(long code, long amount) {}

    // Claim in a short transaction. Never keep a connection open during provider I/O.
    public void poll() {
        var batch = db.query("""
            WITH candidates AS (
                SELECT p.id FROM payments p JOIN orders o ON o.id=p.order_id
                JOIN payment_links l ON l.payment_id=p.id
                LEFT JOIN payment_checks c ON c.payment_id=p.id
                WHERE p.status='PENDING' AND o.status='PENDING' AND o.expires_at>now()
                  AND p.created_at < now()-interval '45 seconds'
                  AND (c.payment_id IS NULL OR (c.next_check<=now() AND NOT c.needs_review))
                ORDER BY c.next_check NULLS FIRST, o.expires_at LIMIT 5
            ), claimed AS (
                INSERT INTO payment_checks(payment_id,next_check)
                SELECT id,now()+interval '90 seconds' FROM candidates
                ON CONFLICT(payment_id) DO UPDATE SET next_check=excluded.next_check
                WHERE payment_checks.next_check<=now() AND NOT payment_checks.needs_review
                RETURNING payment_id
            )
            SELECT p.payos_order_code,p.amount FROM claimed JOIN payments p ON p.id=payment_id
            """, (rs,n) -> new Candidate(rs.getLong(1), rs.getLong(2)));
        for (var item : batch) {
            try {
                check(item.code(), item.amount());
            } catch (Exception failure) {
                operations.record("PayOS check failed");
            }
        }
    }
}

@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name="febspace.order.cleanup.enabled", havingValue="true", matchIfMissing=true)
class PaymentSchedule {
    private final Reconciliation reconciliation;

    @Scheduled(fixedDelay=30000, initialDelay=15000)
    public void poll() {
        reconciliation.poll();
    }
}
