package com.febspace.order.internal;

import com.febspace.db.OrdersQueries;
import com.febspace.db.ProductsQueries;
import com.febspace.db.UsersQueries;
import java.sql.SQLException;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class DeliveryData {
    private final OrdersQueries orders;
    private final UsersQueries users;
    private final ProductsQueries products;

    public record Delivery(OrdersQueries.GetOrderForDeliveryRow order, UsersQueries.GetUserByIdRow user,
            ProductsQueries.GetProductByIdRow product) {}

    @Transactional(readOnly = true)
    public Optional<Delivery> load(UUID id) throws SQLException {
        var row = orders.getOrderForDelivery(id);
        if (row.isEmpty()) return Optional.empty();
        var order = row.get();
        var user = users.getUserById(order.userId()).filter(u -> "ACTIVE".equals(u.status()));
        if (user.isEmpty()) return Optional.empty();
        return Optional.of(new Delivery(order, user.get(), products.getProductById(order.productId()).orElseThrow()));
    }

    @Transactional(rollbackFor = Exception.class)
    public void delivered(UUID id) throws SQLException {
        orders.markOrderDelivered(id);
    }
}
