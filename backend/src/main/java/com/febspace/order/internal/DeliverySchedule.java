package com.febspace.order.internal;

import com.febspace.common.operations.MailDelivery;
import com.febspace.order.OrderCompletedEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name="febspace.order.cleanup.enabled", havingValue="true", matchIfMissing=true)
class DeliverySchedule {
    private final DeliveryQueue queue;
    private final OrderDeliveryListener worker;
    private final MailDelivery mail;
    private final JdbcTemplate db;

    @Scheduled(fixedDelay=15000, initialDelay=10000)
    public void retry() {
        if (!mail.configured()) return;
        queue.expireLeases();
        for (var id : queue.ready()) worker.onOrderCompleted(new OrderCompletedEvent(id));
    }

    @Scheduled(fixedDelay=3600000, initialDelay=60000)
    public void purge() {
        db.update("DELETE FROM account_links WHERE expires_at<=now()");
        db.update("DELETE FROM request_limits WHERE expires_at<=now()");
        db.update("DELETE FROM shopping_steps WHERE happened_at<now()-interval '365 days'");
        db.update("DELETE FROM browser_metrics WHERE hour<now()-interval '7 days'");
        db.update("DELETE FROM operations_metrics WHERE hour<now()-interval '7 days'");
        db.update("DELETE FROM payment_checks WHERE NOT needs_review AND next_check<now()-interval '1 day'");
    }
}
