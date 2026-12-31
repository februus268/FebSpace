package com.febspace.payment.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;

import com.febspace.db.LedgerTransactionsQueries;
import java.sql.SQLException;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import net.datafaker.Faker;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

@SpringBootTest
class PaymentServiceTest {

    private static final String SCHEMA = "payment_test_" + UUID.randomUUID().toString().replace("-", "");
    private final Faker faker = new Faker();

    private final String txRef = "TX-" + UUID.randomUUID();
    private final String payload = "{\"code\":\"00\",\"desc\":\"success\"}";
    private String orderCode;
    private UUID productId;
    private UUID orderId;
    private UUID paymentId;
    private long payosOrderCode;
    private long amount;

    @Autowired
    private PaymentService paymentService;

    @Autowired
    private JdbcTemplate jdbc;

    @MockitoSpyBean
    private LedgerTransactionsQueries ledgerQueries;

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
    void setUpPendingOrderAndPayment() {
        assertThat(jdbc.queryForObject("SELECT current_schema()", String.class)).isEqualTo(SCHEMA);
        UUID userId = jdbc.queryForObject("""
                INSERT INTO users (email, password_hash, full_name)
                VALUES (?, 'unused', ?) RETURNING id
                """, UUID.class, faker.internet().safeEmailAddress(faker.internet().uuidv4()),
                faker.name().fullName());

        String slug = faker.internet().uuidv4();
        amount = faker.number().numberBetween(10000, 500000);
        productId = jdbc.queryForObject("""
                INSERT INTO products (title, slug, description, category, price, storage_key, status)
                VALUES (?, ?, ?, 'TECH', ?, ?, 'PUBLISHED') RETURNING id
                """, UUID.class, faker.book().title(), slug, faker.lorem().sentence(), amount,
                "private/" + slug);

        orderCode = "FS-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        orderId = jdbc.queryForObject("""
                INSERT INTO orders (order_code, user_id, product_id, amount, status, expires_at)
                VALUES (?, ?, ?, ?, 'PENDING', now() + interval '15 minutes') RETURNING id
                """, UUID.class, orderCode, userId, productId, amount);

        payosOrderCode = faker.number().numberBetween(100000L, 999999999L);
        paymentId = jdbc.queryForObject("""
                INSERT INTO payments (payos_order_code, order_id, amount, status)
                VALUES (?, ?, ?, 'PENDING') RETURNING id
                """, UUID.class, payosOrderCode, orderId, amount);
    }

    @Test
    void confirmPayment_validWebhook_completesOrderAndRecordsLedger() throws SQLException {
        paymentService.confirmPayment(payosOrderCode, amount, txRef, payload);
        assertPaymentRecorded();
    }

    @Test
    void confirmPayment_replayedWebhook_preservesOriginalPayment() throws SQLException {
        paymentService.confirmPayment(payosOrderCode, amount, txRef, payload);

        assertThatThrownBy(() -> paymentService.confirmPayment(payosOrderCode, amount, txRef, "{}"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("already processed");
        assertPaymentRecorded();
    }

    @Test
    void confirmPayment_duplicateConcurrentWebhooks_processesOnlyOnce() throws Exception {
        var start = new CyclicBarrier(2);
        Callable<Boolean> webhookCall = () -> {
            start.await(5, TimeUnit.SECONDS);
            try {
                paymentService.confirmPayment(payosOrderCode, amount, txRef, payload);
                return true;
            } catch (IllegalStateException ex) {
                assertThat(ex).hasMessageContaining("already processed");
                return false;
            }
        };

        try (var pool = Executors.newFixedThreadPool(2)) {
            var first = pool.submit(webhookCall);
            var second = pool.submit(webhookCall);
            assertThat(first.get(15, TimeUnit.SECONDS)).isNotEqualTo(second.get(15, TimeUnit.SECONDS));
        }

        assertPaymentRecorded();
    }

    @Test
    void confirmPayment_unknownOrderCode_rejectsPayment() {
        assertThatThrownBy(() -> paymentService.confirmPayment(0L, amount, txRef, payload))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Payment is invalid");
        assertStateUnchanged();
    }

    @Test
    void confirmPayment_amountMismatch_rejectsAndRollsBack() {
        assertThatThrownBy(() -> paymentService.confirmPayment(payosOrderCode, amount - 1000, "TX-BAD", "{}"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Payment is invalid");

        assertStateUnchanged();
    }

    @Test
    void confirmPayment_expiredOrder_rejectsAndRollsBack() {
        jdbc.update("""
                UPDATE orders SET created_at = now() - interval '16 minutes',
                         expires_at = now() - interval '1 minute'
                WHERE id = ?
                """, orderId);

        assertThatThrownBy(() -> paymentService.confirmPayment(payosOrderCode, amount, "TX-EXP", "{}"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Payment is invalid");

        assertStateUnchanged();
    }

    @Test
    void confirmPayment_ledgerFailure_rollsBackAllTables() throws SQLException {
        SQLException failure = new SQLException("Ledger write failed");
        doThrow(failure).when(ledgerQueries)
                .createLedgerEntry(eq(paymentId), eq(orderId), eq("SALE_REVENUE"), anyString());

        assertThatThrownBy(() -> paymentService.confirmPayment(payosOrderCode, amount, txRef, payload))
                .isSameAs(failure);
        assertStateUnchanged();
    }

    @Test
    void confirmPayment_missingLedgerEntry_rollsBackAllTables() throws SQLException {
        doReturn(Optional.empty()).when(ledgerQueries)
                .createLedgerEntry(eq(paymentId), eq(orderId), eq("SALE_REVENUE"), anyString());

        assertThatThrownBy(() -> paymentService.confirmPayment(payosOrderCode, amount, txRef, payload))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Unable to record ledger transaction");
        assertStateUnchanged();
    }

    private void assertPaymentRecorded() {
        var payment = jdbc.queryForMap("SELECT * FROM payments WHERE id = ?", paymentId);
        assertThat(payment).containsEntry("status", "SUCCEEDED")
                .containsEntry("transaction_ref", txRef)
                .containsEntry("raw_webhook_payload", payload);
        assertThat(payment.get("paid_at")).isNotNull();
        var order = jdbc.queryForMap("SELECT status, completed_at FROM orders WHERE id = ?", orderId);
        assertThat(order).containsEntry("status", "COMPLETED");
        assertThat(order.get("completed_at")).isNotNull();
        assertThat(downloadCount()).isOne();
        assertThat(ledgerCount()).isOne();

        // The schema is shared across tests, so earlier entries may contribute to the balance.
        var entry = jdbc.queryForMap("""
                SELECT l.*, (SELECT coalesce(sum(amount), 0)::bigint FROM ledger_transactions
                      WHERE created_at < l.created_at) AS prior_total
                FROM ledger_transactions l WHERE order_id = ?
                """, orderId);
        long priorTotal = (Long) entry.get("prior_total");
        assertThat(entry).containsEntry("payment_id", paymentId)
                .containsEntry("entry_type", "SALE_REVENUE")
                .containsEntry("description", "Revenue from order " + orderCode)
                .containsEntry("amount", amount)
                .containsEntry("balance_before", priorTotal)
                .containsEntry("balance_after", priorTotal + amount);
    }

    private void assertStateUnchanged() {
        assertThat(jdbc.queryForMap("SELECT * FROM payments WHERE id = ?", paymentId))
                .containsEntry("status", "PENDING")
                .containsEntry("transaction_ref", null)
                .containsEntry("raw_webhook_payload", null)
                .containsEntry("paid_at", null);
        assertThat(jdbc.queryForMap("SELECT status, completed_at FROM orders WHERE id = ?", orderId))
                .containsEntry("status", "PENDING")
                .containsEntry("completed_at", null);
        assertThat(downloadCount()).isZero();
        assertThat(ledgerCount()).isZero();
    }

    private int downloadCount() {
        return jdbc.queryForObject("SELECT download_count FROM products WHERE id = ?", Integer.class, productId);
    }

    private int ledgerCount() {
        return jdbc.queryForObject("SELECT count(*) FROM ledger_transactions WHERE order_id = ?", Integer.class,
                orderId);
    }
}
