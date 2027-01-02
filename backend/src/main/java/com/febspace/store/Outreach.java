package com.febspace.store;

import com.febspace.common.operations.MailDelivery;
import com.febspace.common.operations.Operations;
import java.net.URI;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;

@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name="febspace.order.cleanup.enabled",havingValue="true",matchIfMissing=true)
public class Outreach {
    private final JdbcTemplate db;
    private final MailDelivery mail;
    private final Operations operations;
    @Value("${febspace.security.oauth2-redirect-uri}") private URI callback;

    private record Job(UUID id,int attempts) {}
    private record Letter(String email,UUID key,String subject,String body,UUID reminder) {}

    @Scheduled(fixedDelay=30000,initialDelay=60000)
    public void run() {
        if (!mail.configured()) return;
        db.update("""
                INSERT INTO outreach(recipient,reminder)
                SELECT o.user_id,o.id FROM orders o JOIN growth_accounts g ON g.user_id=o.user_id
                WHERE g.reminders AND o.status='PENDING' AND o.amount>0
                AND o.created_at>=g.consent_updated AND o.created_at<=now()-interval '5 minutes'
                AND o.expires_at>now()+interval '2 minutes'
                ON CONFLICT DO NOTHING
                """);
        db.update("UPDATE outreach SET state='FAILED' WHERE state='SENDING' AND due<=now() AND attempts>=3");
        // One lease at a time so a slow provider cannot cause another worker to replay a batch.
        for (int i=0;i<5;i++) {
            var jobs=db.query("""
                    UPDATE outreach SET state='SENDING',attempts=attempts+1,due=now()+interval '2 minutes'
                    WHERE id=(SELECT id FROM outreach WHERE state IN ('WAITING','SENDING')
                        AND due<=now() AND attempts<3 ORDER BY reminder NULLS LAST,due LIMIT 1 FOR UPDATE SKIP LOCKED)
                    RETURNING id,attempts
                    """,(rs,n)->new Job(rs.getObject(1,UUID.class),rs.getInt(2)));
            if (jobs.isEmpty()) return;
            send(jobs.getFirst());
        }
    }

    private void send(Job job) {
        var letters=db.query("""
                SELECT u.email,g.unsubscribe_key,c.subject,c.body,a.reminder
                FROM outreach a JOIN users u ON u.id=a.recipient JOIN growth_accounts g ON g.user_id=u.id
                LEFT JOIN campaigns c ON c.id=a.campaign LEFT JOIN orders o ON o.id=a.reminder
                LEFT JOIN payments p ON p.order_id=o.id LEFT JOIN products d ON d.id=o.product_id
                WHERE a.id=? AND u.status='ACTIVE' AND u.role='CUSTOMER'
                AND ((c.id IS NOT NULL AND g.marketing AND c.created_at>=g.consent_updated)
                  OR (g.reminders AND o.status='PENDING' AND o.created_at>=g.consent_updated
                  AND o.expires_at>now()+interval '2 minutes' AND p.status='PENDING'
                  AND d.status='PUBLISHED' AND EXISTS(SELECT 1 FROM payment_links l WHERE l.payment_id=p.id)
                  AND NOT EXISTS(SELECT 1 FROM payment_checks pc WHERE pc.payment_id=p.id AND pc.needs_review)
                  AND NOT EXISTS(SELECT 1 FROM payment_alerts pa WHERE pa.provider_code=p.payos_order_code)
                  AND NOT EXISTS(SELECT 1 FROM order_vouchers v WHERE v.order_id=o.id AND v.list_price<>d.price)
                  AND (o.amount=d.price OR EXISTS(SELECT 1 FROM order_vouchers v WHERE v.order_id=o.id AND v.list_price=d.price))))
                """,(rs,n)->new Letter(rs.getString(1),rs.getObject(2,UUID.class),rs.getString(3),
                    rs.getString(4),rs.getObject(5,UUID.class)),job.id());
        String state="SKIPPED";
        if (!letters.isEmpty()) {
            var letter=letters.getFirst();
            boolean reminder=letter.reminder()!=null;
            String subject=reminder?"Kiểm tra đơn hàng đang chờ":letter.subject();
            String body=reminder?"Đơn hàng đang chờ xác nhận. Nếu bạn đã chuyển khoản, vui lòng không thanh toán lần nữa.":letter.body();
            String page=reminder?"/account/orders?view="+letter.reminder():"/shop";
            String html="<p>"+HtmlUtils.htmlEscape(body).replace("\n","<br>")+"</p><p><a href=\""
                    +callback.resolve(page)+"\">"+(reminder?"Xem đơn hàng":"Xem tài liệu")+"</a></p>"
                    +"<p><a href=\""+callback.resolve("/unsubscribe#"+letter.key())+"\">Ngừng nhận email giới thiệu và nhắc đơn</a></p>";
            try {
                mail.send(letter.email(),"[FebSpace] "+subject,html,List.of(),"outreach-"+job.id());
                state="SENT";
            } catch(Exception ex) {
                state=job.attempts()>=3?"FAILED":"WAITING";
                operations.record("Outreach delivery failed");
            }
        }
        db.update("""
                UPDATE outreach SET state=?,due=now()+interval '2 minutes'
                WHERE id=? AND attempts=? AND state='SENDING'
                """,state,job.id(),job.attempts());
    }
}
