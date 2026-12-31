package com.febspace.order.internal;

import com.febspace.db.OrdersQueries;
import java.sql.SQLException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class OrderCleanupService {

    private final OrdersQueries ordersQueries;

    @Transactional(rollbackFor = Exception.class)
    public int cancelExpiredOrders() throws SQLException {
        // The same query also marks pending payments for cancelled orders as failed.
        return ordersQueries.cancelExpiredOrders().size();
    }
}
