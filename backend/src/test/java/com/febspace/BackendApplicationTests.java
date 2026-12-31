package com.febspace;

import com.febspace.db.LedgerTransactionsQueries;
import com.febspace.db.OrdersQueries;
import com.febspace.db.PaymentsQueries;
import com.febspace.db.ProductsQueries;
import com.febspace.db.UsersQueries;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.List;
import java.util.UUID;
import javax.sql.DataSource;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class BackendApplicationTests {
    private static final String SCHEMA = "febspace_test_" + UUID.randomUUID().toString().replace("-", "");

    @DynamicPropertySource
    static void isolateDatabase(DynamicPropertyRegistry properties) {
        properties.add("spring.flyway.schemas", () -> SCHEMA);
        properties.add("spring.flyway.default-schema", () -> SCHEMA);
        properties.add("spring.datasource.hikari.schema", () -> SCHEMA);
    }

    @AfterAll
    static void removeTestSchema(@Autowired DataSource source) throws SQLException {
        try (var db = source.getConnection(); var statement = db.createStatement()) {
            statement.execute("DROP SCHEMA " + SCHEMA + " CASCADE");
        }
    }

    @Test
    void storefront(@Autowired DataSource source) throws SQLException {
        try (var db = source.getConnection()) {
            assertEquals(SCHEMA, db.getSchema());
            db.setAutoCommit(false);
            try {
                verifyCheckout(db);
            } finally {
                db.rollback();
            }
        }
    }

    private void verifyCheckout(Connection db) throws SQLException {
        var users = new UsersQueries(db);
        var products = new ProductsQueries(db);
        var orders = new OrdersQueries(db);
        var payments = new PaymentsQueries(db);
        var ledger = new LedgerTransactionsQueries(db);
        var user = users.createUser("Reader@example.org", "hash", "Reader").orElseThrow();
        assertEquals(user.id(), users.getUserByEmail("reader@example.org").orElseThrow().id());
        assertEquals("CUSTOMER", users.getUserById(user.id()).orElseThrow().role());

        var free = products.createProduct("SQL", "sql", "Basics", "TECH", 0,
                null, null, "private/sql", "PUBLISHED").orElseThrow();
        var paid = products.createProduct("CV", "cv", "Design", "CAREER", 59000,
                null, null, "private/cv", "DRAFT").orElseThrow();
        assertTrue(products.getProductBySlug("cv").isEmpty());
        assertTrue(orders.createOrder("DRAFT", user.id(), paid.id()).isEmpty());
        assertEquals(1, products.listPublishedProducts("", "newest", "", "", "", 10, 0).size());
        products.updateProduct("CV", "cv", "Design", "CAREER", 59000,
                null, null, "private/cv", "PUBLISHED", paid.id()).orElseThrow();

        var gift = orders.createOrder("FREE", user.id(), free.id()).orElseThrow();
        assertEquals("COMPLETED", gift.status());
        assertEquals(0, gift.amount());
        assertNull(gift.deliveredAt());
        assertEquals(gift.id(), orders.markOrderDelivered(gift.id()).orElseThrow());
        assertTrue(orders.markOrderDelivered(gift.id()).isEmpty());
        assertNotNull(orders.getOrderById(gift.id()).orElseThrow().deliveredAt());
        assertTrue(orders.createOrder("DUP", user.id(), free.id()).isEmpty());
        assertTrue(payments.createPayment(1, gift.id()).isEmpty());
        assertEquals(0L, ledger.getLatestLedgerBalance().orElseThrow());
        products.incrementDownloadCount(free.id()).orElseThrow();
        assertEquals(1, products.getProductById(free.id()).orElseThrow().downloadCount());

        var order = orders.createOrder("PAID", user.id(), paid.id()).orElseThrow();
        assertEquals("PENDING", order.status());
        assertTrue(orders.markOrderDelivered(order.id()).isEmpty());
        assertTrue(orders.createOrder("DUP2", user.id(), paid.id()).isEmpty());
        var payment = payments.createPayment(2, order.id()).orElseThrow();
        assertEquals(59000, payment.amount());
        assertTrue(orders.completeOrder(order.id()).isEmpty());
        assertTrue(payments.markPaymentSucceeded(2, 1, "REF", "{}").isEmpty());
        payments.markPaymentSucceeded(2, 59000, "REF", "{}").orElseThrow();
        assertTrue(payments.markPaymentSucceeded(2, 59000, "REF", "{}").isEmpty());
        assertEquals(payment.id(), payments.getPaymentByTransactionRef("REF").orElseThrow().id());
        orders.completeOrder(order.id()).orElseThrow();
        assertTrue(orders.getCompletedOrderByUserAndProduct(user.id(), paid.id()).isPresent());
        var sale = ledger.createLedgerEntry(payment.id(), order.id(), "SALE_REVENUE", "CV").orElseThrow();
        assertEquals(0, sale.balanceBefore());
        assertEquals(59000, sale.balanceAfter());
        assertTrue(ledger.createLedgerEntry(payment.id(), order.id(), "SALE_REVENUE", "retry").isEmpty());
        var refund = ledger.createLedgerEntry(null, order.id(), "REFUND", "Return").orElseThrow();
        assertEquals(sale.balanceAfter(), refund.balanceBefore());
        assertEquals(0, refund.balanceAfter());
        assertTrue(orders.markOrderDelivered(order.id()).isEmpty());
        assertTrue(orders.getCompletedOrderByUserAndProduct(user.id(), paid.id()).isEmpty());
        assertEquals(2, ledger.listLedgerTransactions(10, 0).size());

        var other = users.createUser("other@example.org", "hash", "Other").orElseThrow();
        var late = orders.createOrder("LATE", other.id(), paid.id()).orElseThrow();
        payments.createPayment(3, late.id()).orElseThrow();
        try (var sql = db.prepareStatement("""
                UPDATE orders SET created_at = now() - interval '1 hour',
                    expires_at = now() - interval '1 minute' WHERE id = ?
                """)) {
            sql.setObject(1, late.id());
            sql.executeUpdate();
        }
        assertTrue(payments.markPaymentSucceeded(3, 59000, "LATE", "{}").isEmpty());
        assertEquals(List.of(late.id()), orders.cancelExpiredOrders());
        assertEquals("FAILED", payments.getPaymentByPayosOrderCode(3).orElseThrow().status());
        assertEquals("CANCELLED", orders.getOrderById(late.id()).orElseThrow().status());
        assertTrue(orders.createOrder("RETRY", other.id(), paid.id()).isPresent());
        assertEquals(2, orders.listUserOrders(other.id(), 10, 0).size());

        for (String command : List.of("UPDATE ledger_transactions SET amount = 1",
                "DELETE FROM ledger_transactions", "TRUNCATE ledger_transactions")) {
            var savepoint = db.setSavepoint();
            try (var sql = db.createStatement()) {
                var error = assertThrows(SQLException.class, () -> sql.execute(command));
                assertTrue(error.getMessage().contains("append-only"));
            } finally {
                db.rollback(savepoint);
            }
        }
    }
}
