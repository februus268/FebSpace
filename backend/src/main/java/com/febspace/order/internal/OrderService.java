package com.febspace.order.internal;

import com.febspace.order.OrderCompletedEvent;
import com.febspace.db.OrdersQueries;
import com.febspace.db.ProductsQueries;
import com.febspace.db.UsersQueries;
import com.febspace.payment.internal.PaymentService;
import com.febspace.payment.internal.PaymentService.PaymentDetails;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class OrderService {

    private final Vouchers vouchers;
    private final org.springframework.jdbc.core.JdbcTemplate db;
    private final OrdersQueries ordersQueries;
    private final ProductsQueries productsQueries;
    private final UsersQueries usersQueries;
    private final PaymentService paymentService;
    private final ApplicationEventPublisher eventPublisher;

    public record OrderDetails(UUID id, String orderCode, UUID productId, long amount, String status,
            OffsetDateTime expiresAt, OffsetDateTime completedAt, OffsetDateTime createdAt, PaymentDetails payment,
            String productTitle, boolean refunded, long currentPrice, Vouchers.Discount voucher) {
        public boolean priceChanged() {
            return "PENDING".equals(status) && amount != currentPrice;
        }

        public OrderDetails withPayment(PaymentDetails details) {
            return new OrderDetails(id, orderCode, productId, amount, status, expiresAt, completedAt, createdAt,
                    details, productTitle, refunded, currentPrice, voucher);
        }
    }

    public record OrderSummary(UUID id, String orderCode, UUID productId, String productTitle, long amount,
            String status, OffsetDateTime expiresAt, OffsetDateTime completedAt, OffsetDateTime createdAt,
            boolean refunded) {}

    public record Tracking(UUID id, String orderCode, String productTitle, long amount, String status,
            OffsetDateTime createdAt, OffsetDateTime completedAt, OffsetDateTime paidAt,
            OffsetDateTime deliveredAt, boolean refunded) {}

    @Transactional(readOnly = true)
    public Tracking trackOrder(UUID userId, String code) throws SQLException {
        requireCustomer(userId);
        var row = ordersQueries.trackUserOrder(userId, code.trim().toUpperCase(java.util.Locale.ROOT))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found."));
        return new Tracking(row.id(), row.orderCode(), row.productTitle(), row.amount(), row.status(),
                row.createdAt(), row.completedAt(), row.paidAt(), row.deliveredAt(), row.refunded());
    }

    public record Placement(OrderDetails order, boolean created) {}

    @Transactional(rollbackFor = Exception.class)
    public UUID placeOrder(UUID userId, UUID productId) throws SQLException {
        return tryCreateOrder(userId, productId, null).orElseThrow(() ->
                new IllegalStateException("Unable to create the order. You may have already ordered or own this document."));
    }

    @Transactional(rollbackFor = Exception.class)
    public Placement placeOrResumeOrder(UUID userId, UUID productId) throws SQLException {
        return placeOrResumeOrder(userId, productId, null);
    }

    @Transactional(rollbackFor = Exception.class)
    public Placement placeOrResumeOrder(UUID userId, UUID productId, String voucherCode) throws SQLException {
        return placeOrResumeOrder(userId,productId,voucherCode,null);
    }

    @Transactional(rollbackFor = Exception.class)
    public Placement placeOrResumeOrder(UUID userId, UUID productId, String voucherCode, UUID referral) throws SQLException {
        requireCustomer(userId);
        String code = Vouchers.normalize(voucherCode);
        var created = tryCreateOrder(userId, productId, code);
        // A concurrent checkout may have created the pending order first.
        UUID id = created.isPresent() ? created.get() : ordersQueries.getPendingOrderId(userId, productId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
                        "This product is unavailable or already purchased."));
        var order = findOwnedOrder(userId, id);
        if (code != null && (order.voucher() == null || !code.equals(order.voucher().code()))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot change the voucher of a pending payment.");
        }
        // Orders created before the payment integration may not have a payment yet.
        if (order.amount() > 0 && order.payment() == null) {
            paymentService.preparePayment(id);
            order = order.withPayment(paymentService.getPayment(id));
        }
        if (created.isPresent() && referral != null && order.amount()>0) {
            db.update("""
                    INSERT INTO order_sources(order_id,partner)
                    SELECT ?,g.user_id FROM growth_accounts g JOIN users u ON g.user_id=u.id
                    WHERE g.code=? AND g.user_id<>? AND u.status='ACTIVE' AND u.role='CUSTOMER'
                    """,id,referral,userId);
        }
        return new Placement(order, created.isPresent());
    }

    @Transactional(rollbackFor = Exception.class)
    public Placement replaceUnpaidOrder(UUID userId, OrderDetails previous) throws SQLException {
        // A webhook may have completed the order during the PayOS round trip.
        if (!previous.priceChanged() || ordersQueries.cancelUnpaidOrder(previous.id(), userId).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Order changed. Check My orders.");
        }
        var replacement = placeOrResumeOrder(userId, previous.productId(),
                previous.voucher() == null || previous.currentPrice() == 0 ? null : previous.voucher().code());
        if (replacement.created() && replacement.order().amount()>0) {
            db.update("""
                    INSERT INTO order_sources(order_id,partner)
                    SELECT ?,partner FROM order_sources WHERE order_id=?
                    """,replacement.order().id(),previous.id());
        }
        return replacement;
    }

    private Optional<UUID> tryCreateOrder(UUID userId, UUID productId, String code) throws SQLException {
        String orderCode = "FS-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        var order = ordersQueries.createOrder(orderCode, userId, productId);
        if (order.isPresent() && code != null) {
            vouchers.apply(order.get().id(), code, order.get().amount());
        }
        if (order.isPresent() && "COMPLETED".equals(order.get().status())) {
            productsQueries.incrementDownloadCount(productId)
                    .orElseThrow(() -> new IllegalStateException("Unable to update the download count for this document."));
            var completed = order.get();
            eventPublisher.publishEvent(new OrderCompletedEvent(completed.id()));
        }
        if (order.isPresent() && order.get().amount() > 0) {
            paymentService.preparePayment(order.get().id());
        }
        return order.map(row -> row.id());
    }

    @Transactional(readOnly = true)
    public List<OrderSummary> listOrders(UUID userId, int limit, int offset) throws SQLException {
        requireCustomer(userId);
        if (limit < 1 || limit > 100 || offset < 0) {
            throw new IllegalArgumentException("Limit must be between 1 and 100 and offset must be non-negative.");
        }
        return ordersQueries.listUserOrders(userId, limit, offset).stream()
                .map(row -> new OrderSummary(row.id(), row.orderCode(), row.productId(), row.productTitle(),
                        row.amount(), row.status(), row.expiresAt(), row.completedAt(), row.createdAt(), row.refunded()))
                .toList();
    }

    @Transactional(readOnly = true)
    public OrderDetails getOrder(UUID userId, UUID orderId) throws SQLException {
        requireCustomer(userId);
        return findOwnedOrder(userId, orderId);
    }

    @Transactional(readOnly = true)
    public OrderDetails forProduct(UUID userId, UUID productId) throws SQLException {
        requireCustomer(userId);
        var id = ordersQueries.getCurrentProductOrder(userId, productId);
        return id.isPresent() ? findOwnedOrder(userId, id.get()) : null;
    }

    @Transactional(readOnly = true)
    public OrderDetails forPayment(UUID userId, long code) throws SQLException {
        requireCustomer(userId);
        var id = ordersQueries.getReturnedOrder(userId, code)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found."));
        return findOwnedOrder(userId, id);
    }

    @Transactional(readOnly = true)
    public UUID downloadableProduct(UUID userId, UUID orderId) throws SQLException {
        requireCustomer(userId);
        var order = ownedOrder(userId, orderId);
        ordersQueries.getCompletedOrderByUserAndProduct(userId, order.productId())
                .filter(completed -> orderId.equals(completed.id()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "This order is not eligible for download."));

        return order.productId();
    }

    private OrderDetails findOwnedOrder(UUID userId, UUID orderId) throws SQLException {
        var row = ownedOrder(userId, orderId);
        var payment = row.amount() > 0 ? paymentService.getPayment(orderId) : null;
        var voucher = vouchers.forOrder(row.id(), row.amount());
        long currentPrice = Vouchers.currentPrice(voucher, row.currentPrice());
        if (payment != null && "PENDING".equals(row.status()) && row.amount() != currentPrice) {
            payment = new PaymentDetails(payment.status(), payment.payosOrderCode(), null, null);
        }
        return new OrderDetails(row.id(), row.orderCode(), row.productId(), row.amount(), row.status(),
                row.expiresAt(), row.completedAt(), row.createdAt(),
                payment, row.productTitle(), row.refunded(), currentPrice, voucher);
    }

    private OrdersQueries.GetOrderByIdRow ownedOrder(UUID userId, UUID orderId) throws SQLException {
        return ordersQueries.getOrderById(orderId)
                .filter(order -> userId.equals(order.userId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found."));
    }

    private void requireCustomer(UUID userId) throws SQLException {
        usersQueries.getUserById(userId)
                .filter(user -> "ACTIVE".equals(user.status()) && "CUSTOMER".equals(user.role()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "An active customer account is required."));
    }
}
