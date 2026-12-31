package com.febspace.order.internal;

import java.sql.SQLException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "febspace.order.cleanup.enabled", havingValue = "true", matchIfMissing = true)
class OrderCleanupScheduler {

    private final OrderCleanupService cleanupService;

    @Scheduled(fixedDelay = 60_000)
    public void runCleanup() throws SQLException {
        int cancelled = cleanupService.cancelExpiredOrders();
        if (cancelled > 0) {
            log.info("Expired orders cancelled: {}", cancelled);
        }
    }
}
