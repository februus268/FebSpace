package com.febspace.common.operations;

import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class Operations {
    private final JdbcTemplate db;

    // Store only application-defined categories. No tokens, email addresses, URLs or payloads.
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(String category) {
        log.warn("FebSpace event {}", category);
        try {
            db.update("""
                INSERT INTO operations_metrics(hour,event) VALUES(date_trunc('hour', now()),?)
                ON CONFLICT(hour,event) DO UPDATE SET occurrences=operations_metrics.occurrences+1
                """, category);
        } catch (RuntimeException failure) {
            log.error("Cannot persist operations metric {}", category);
        }
    }

    public void alert(long code, String reason) {
        int created = db.update("""
                INSERT INTO payment_alerts(provider_code,reason) VALUES(?,?)
                ON CONFLICT DO NOTHING
                """, code, reason);
        if (created > 0) {
            log.error("PayOS reconciliation required for order {}", code);
            record("Payment needs review");
        }
    }

    public record Snapshot(boolean mailConfigured, long waiting, long failed, long review,
            List<Map<String,Object>> events) {}

    public Snapshot snapshot(boolean mailConfigured) {
        return new Snapshot(mailConfigured,
                db.queryForObject("SELECT count(*) FROM delivery_jobs WHERE state IN ('WAITING','SENDING')", Long.class),
                db.queryForObject("SELECT count(*) FROM delivery_jobs WHERE state='FAILED'", Long.class),
                db.queryForObject("SELECT count(*) FROM payment_alerts WHERE acknowledged_at IS NULL", Long.class),
                db.queryForList("""
                    SELECT event, max(hour) AS latest, sum(occurrences) AS total FROM operations_metrics
                    WHERE hour >= date_trunc('hour',now()) - interval '23 hours'
                    GROUP BY event ORDER BY total DESC
                    """));
    }
}
