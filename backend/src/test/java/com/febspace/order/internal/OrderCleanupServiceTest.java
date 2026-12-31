package com.febspace.order.internal;

import static org.assertj.core.api.Assertions.assertThat;

import com.febspace.db.OrdersQueries;
import com.febspace.db.PaymentsQueries;
import com.febspace.db.ProductsQueries;
import com.febspace.db.UsersQueries;
import java.sql.SQLException;
import java.util.UUID;
import net.datafaker.Faker;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest(properties = "febspace.order.cleanup.enabled=false")
@Transactional
class OrderCleanupServiceTest {

    private static final String SCHEMA = "cleanup_test_" + UUID.randomUUID().toString().replace("-", "");
    private final Faker faker = new Faker();
    private UUID orderId;

    @Autowired
    private OrderCleanupService cleanup;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private UsersQueries users;

    @Autowired
    private ProductsQueries products;

    @Autowired
    private OrdersQueries orders;

    @Autowired
    private PaymentsQueries payments;

    @DynamicPropertySource
    static void isolateDatabase(DynamicPropertyRegistry properties) {
        properties.add("spring.flyway.schemas", () -> SCHEMA);
        properties.add("spring.flyway.default-schema", () -> SCHEMA);
        properties.add("spring.datasource.hikari.schema", () -> SCHEMA);
    }

    @AfterAll
    static void removeTestSchema(@Autowired JdbcTemplate jdbc) {
        jdbc.execute("DROP SCHEMA " + SCHEMA + " CASCADE");
    }

    @BeforeEach
    void createPendingOrder() throws SQLException {
        assertThat(jdbc.queryForObject("SELECT current_schema()", String.class)).isEqualTo(SCHEMA);
        var user = users.createUser(faker.internet().safeEmailAddress(), "unused", faker.name().fullName())
                .orElseThrow();
        var product = products.createProduct(faker.book().title(), faker.internet().uuidv4(), "Sample",
                "TECH", 59000, null, null, "private/sample", "PUBLISHED").orElseThrow();
        orderId = orders.createOrder("FS-CLEANUP", user.id(), product.id()).orElseThrow().id();
    }

    @Test
    void expiredOrder_failsPendingPaymentOnlyOnce() throws SQLException {
        createPayment();
        expireOrder();

        assertThat(cleanup.cancelExpiredOrders()).isOne();
        assertThat(cleanup.cancelExpiredOrders()).isZero();
        assertStatuses("CANCELLED", "FAILED");
    }

    @Test
    void expiredOrderWithoutPayment_isCancelled() throws SQLException {
        expireOrder();

        assertThat(cleanup.cancelExpiredOrders()).isOne();
        assertThat(orders.getOrderById(orderId).orElseThrow().status()).isEqualTo("CANCELLED");
    }

    @Test
    void unexpiredOrder_remainsPending() throws SQLException {
        createPayment();

        assertThat(cleanup.cancelExpiredOrders()).isZero();
        assertStatuses("PENDING", "PENDING");
    }

    @Test
    void successfulPayment_protectsOrderAwaitingCompletion() throws SQLException {
        createPayment();
        payments.markPaymentSucceeded(1L, 59000L, "TX-CLEANUP", "{}").orElseThrow();
        expireOrder();

        assertThat(cleanup.cancelExpiredOrders()).isZero();
        assertStatuses("PENDING", "SUCCEEDED");
    }

    @Test
    void completedOrder_remainsCompleted() throws SQLException {
        createPayment();
        payments.markPaymentSucceeded(1L, 59000L, "TX-CLEANUP", "{}").orElseThrow();
        orders.completeOrder(orderId).orElseThrow();
        expireOrder();

        assertThat(cleanup.cancelExpiredOrders()).isZero();
        assertStatuses("COMPLETED", "SUCCEEDED");
    }

    private void createPayment() throws SQLException {
        payments.createPayment(1L, orderId).orElseThrow();
    }

    private void expireOrder() {
        // PostgreSQL keeps now() fixed throughout this test transaction.
        jdbc.update("""
                UPDATE orders SET created_at = now() - interval '15 minutes', expires_at = now()
                WHERE id = ?
                """, orderId);
    }

    private void assertStatuses(String orderStatus, String paymentStatus) throws SQLException {
        assertThat(orders.getOrderById(orderId).orElseThrow().status()).isEqualTo(orderStatus);
        assertThat(payments.getPaymentByPayosOrderCode(1L).orElseThrow().status()).isEqualTo(paymentStatus);
    }
}
