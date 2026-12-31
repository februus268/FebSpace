package com.febspace.payment.api;

import static java.nio.charset.StandardCharsets.UTF_8;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.febspace.order.internal.OrderService;
import java.util.HexFormat;
import java.util.UUID;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest(properties = {"febspace.order.cleanup.enabled=false", "febspace.payos.checksum-key=test-key",
        "febspace.payos.client-id=", "febspace.payos.api-key="})
@AutoConfigureMockMvc
class PaymentWebhookControllerTest {
    private static final String SCHEMA = "webhook_test_" + UUID.randomUUID().toString().replace("-", "");

    @Autowired private MockMvc mvc;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private OrderService orders;

    private long code;
    private UUID orderId;
    private String reference;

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
    void createPayment() throws Exception {
        reference = UUID.randomUUID().toString();
        UUID user = jdbc.queryForObject("""
                INSERT INTO users (email, password_hash, full_name) VALUES (?, 'unused', 'Buyer') RETURNING id
                """, UUID.class, reference + "@example.org");
        UUID product = jdbc.queryForObject("""
                INSERT INTO products (title, slug, description, category, price, storage_key, status)
                VALUES ('Guide', ?, 'Guide', 'TECH', 59000, 'private/guide', 'PUBLISHED') RETURNING id
                """, UUID.class, reference);
        orderId = orders.placeOrder(user, product);
        code = jdbc.queryForObject("SELECT payos_order_code FROM payments WHERE order_id = ?", Long.class, orderId);
    }

    private String signed(long amount, String currency, String ref) throws Exception {
        String canonical = "amount=" + amount + "&code=00&currency=" + currency + "&orderCode=" + code
                + "&reference=" + ref;
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec("test-key".getBytes(UTF_8), "HmacSHA256"));
        String signature = HexFormat.of().formatHex(mac.doFinal(canonical.getBytes(UTF_8)));
        return """
                {"code":"00","success":true,"data":{"orderCode":%d,"reference":"%s",
                 "currency":"%s","code":"00","amount":%d},"signature":"%s"}
                """.formatted(code, ref, currency, amount, signature);
    }

    private ResultActions send(String payload) throws Exception {
        return mvc.perform(post("/api/v1/payments/webhook").contentType(MediaType.APPLICATION_JSON)
                .content(payload.getBytes(UTF_8)));
    }

    private void assertPending() {
        assertThat(jdbc.queryForObject("SELECT status FROM orders WHERE id = ?", String.class, orderId))
                .isEqualTo("PENDING");
        assertThat(jdbc.queryForObject("SELECT status FROM payments WHERE order_id = ?", String.class, orderId))
                .isEqualTo("PENDING");
    }

    @Test
    void registrationSampleRequiresValidSignatureAndLeavesOrderPending() throws Exception {
        send(signed(59000, "VND", reference).replace("\"success\":true,", ""))
                .andExpect(status().isBadRequest());
        code = 123;
        var sample = signed(3000, "VND", "TF230204212323");
        var probe = sample.replace("\"success\":true,", "");
        send(probe.replace("3000", "3001")).andExpect(status().isUnauthorized());
        send(sample.replace("true", "false")).andExpect(status().isBadRequest());
        send(probe).andExpect(status().isOk());
        send(sample).andExpect(status().isOk());
        assertPending();
    }

    @Test
    void signedReplayAcknowledgedOnlyOnce() throws Exception {
        String original = signed(59000, "VND", reference);
        send(original).andExpect(status().isOk());
        send(original.strip()).andExpect(status().isOk());
        send(signed(59000, "VND", "different")).andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("SELECT raw_webhook_payload FROM payments WHERE order_id = ?",
                String.class, orderId)).isEqualTo(original);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM ledger_transactions WHERE order_id = ?",
                Integer.class, orderId)).isOne();
    }

    @Test
    void simultaneousDeliveriesAreBothAcknowledged() throws Exception {
        String payload = signed(59000, "VND", reference);
        var start = new CyclicBarrier(2);
        java.util.concurrent.Callable<Integer> task = () -> {
            start.await(5, TimeUnit.SECONDS);
            return send(payload).andReturn().getResponse().getStatus();
        };
        try (var pool = Executors.newFixedThreadPool(2)) {
            var a = pool.submit(task);
            var b = pool.submit(task);
            assertThat(a.get(15, TimeUnit.SECONDS)).isEqualTo(200);
            assertThat(b.get(15, TimeUnit.SECONDS)).isEqualTo(200);
        }
        assertThat(jdbc.queryForObject("SELECT count(*) FROM ledger_transactions WHERE order_id = ?",
                Integer.class, orderId)).isOne();
    }

    @Test
    void rejectsTamperedAndInvalidNotifications() throws Exception {
        String original = signed(59000, "VND", reference);
        send(original.replace(reference, "changed")).andExpect(status().isUnauthorized());
        send(original.replace("true", "false")).andExpect(status().isBadRequest());
        send("{").andExpect(status().isBadRequest());
        send(signed(59000, "USD", reference)).andExpect(status().isBadRequest());
        send(signed(58000, "VND", reference)).andExpect(status().isConflict());
        assertPending();
    }

    @Test
    void latePaymentRequiresReconciliation() throws Exception {
        jdbc.update("UPDATE orders SET created_at=now()-interval '1 hour', expires_at=now() WHERE id=?", orderId);
        send(signed(59000, "VND", reference)).andExpect(status().isConflict());
        assertPending();
    }

    @Test
    void referenceCannotBeReusedAcrossOrders() throws Exception {
        String ref = reference;
        send(signed(59000, "VND", ref)).andExpect(status().isOk());
        createPayment();
        send(signed(59000, "VND", ref)).andExpect(status().isConflict());
        assertPending();
    }
}
