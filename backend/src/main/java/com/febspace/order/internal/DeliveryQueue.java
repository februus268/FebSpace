package com.febspace.order.internal;

import com.febspace.common.operations.MailDelivery;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class DeliveryQueue {
    private final JdbcTemplate db;
    private final MailDelivery mail;

    @Transactional
    public void resend(UUID owner, UUID id) {
        if (!mail.configured()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "Email is temporarily unavailable. Download your document from My orders.");
        int changed = db.update("""
                INSERT INTO delivery_jobs(order_id)
                SELECT o.id FROM orders o JOIN users u ON u.id=o.user_id
                WHERE o.id=? AND o.user_id=? AND o.status='COMPLETED' AND u.status='ACTIVE' AND u.role='CUSTOMER'
                  AND NOT EXISTS(SELECT 1 FROM ledger_transactions WHERE order_id=o.id AND entry_type='REFUND')
                ON CONFLICT(order_id) DO UPDATE SET state='WAITING', next_attempt=now(), attempts=0, job_id=gen_random_uuid()
                WHERE delivery_jobs.state IN ('SENT','FAILED','SKIPPED')
                """, id, owner);
        if (changed == 0) throw new ResponseStatusException(HttpStatus.CONFLICT,
                "This order is unavailable or delivery is already queued.");
    }

    public List<UUID> ready() {
        return db.query("""
                SELECT order_id FROM delivery_jobs WHERE state IN ('WAITING','SENDING') AND next_attempt <= now()
                ORDER BY next_attempt LIMIT 5
                """, (rs,n) -> rs.getObject(1, UUID.class));
    }

    public record Claim(UUID id, int attempt) {}

    public Claim claim(UUID order) {
        return db.query("""
                UPDATE delivery_jobs SET state='SENDING', attempts=attempts+1, next_attempt=now()+interval '10 minutes'
                WHERE order_id=? AND state IN ('WAITING','SENDING') AND next_attempt<=now() AND attempts<4
                RETURNING job_id, attempts
                """, (rs,n) -> new Claim(rs.getObject(1,UUID.class), rs.getInt(2)), order)
                .stream().findFirst().orElse(null);
    }

    public void finish(Claim job, String state) {
        db.update("""
                UPDATE delivery_jobs SET state=?, next_attempt=now()+
                    CASE attempts WHEN 1 THEN interval '1 minute' WHEN 2 THEN interval '5 minutes' ELSE interval '20 minutes' END
                WHERE job_id=? AND attempts=? AND state='SENDING'
                """, state, job.id(), job.attempt());
    }

    public void expireLeases() {
        db.update("UPDATE delivery_jobs SET state='FAILED' WHERE state='SENDING' AND attempts>=4 AND next_attempt<=now()");
    }
}
