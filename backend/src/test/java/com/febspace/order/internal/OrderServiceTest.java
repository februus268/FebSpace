package com.febspace.order.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;

import com.febspace.db.ProductsQueries;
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
class OrderServiceTest {

    // Let the service own the transaction so assertions observe committed database
    // state.
    private static final String SCHEMA = "order_test_" + UUID.randomUUID().toString().replace("-", "");
    private final Faker faker = new Faker();
    private UUID userId;
    private UUID productId;

    @Autowired
    private OrderService orderService;

    @Autowired
    private JdbcTemplate jdbc;

    @MockitoSpyBean
    private ProductsQueries productsQueries;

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
    void createFreeProductAndUser() {
        assertThat(jdbc.queryForObject("SELECT current_schema()", String.class)).isEqualTo(SCHEMA);
        userId = jdbc.queryForObject("""
                INSERT INTO users (email, password_hash, full_name)
                VALUES (?, 'unused', ?) RETURNING id
                """, UUID.class, faker.internet().safeEmailAddress(faker.internet().uuidv4()), faker.name().fullName());
        String slug = faker.internet().uuidv4();
        productId = jdbc.queryForObject("""
                INSERT INTO products (title, slug, description, category, price, storage_key, status)
                VALUES (?, ?, ?, 'TECH', 0, ?, 'PUBLISHED') RETURNING id
                """, UUID.class, faker.book().title(), slug, faker.lorem().sentence(), "private/" + slug);
    }

    @Test
    void placeOrder_freeProduct_completesOrderAndIncrementsDownloads() throws SQLException {
        UUID orderId = orderService.placeOrder(userId, productId);

        assertOrder(orderId, "COMPLETED", 0);
        assertThat(downloadCount()).isOne();
    }

    @Test
    void placeOrder_paidProduct_usesCatalogPriceAndWaitsForPayment() throws SQLException {
        long price = faker.number().numberBetween(1000, 100000);
        jdbc.update("UPDATE products SET price = ? WHERE id = ?", price, productId);

        UUID orderId = orderService.placeOrder(userId, productId);

        assertOrder(orderId, "PENDING", price);
        assertThat(downloadCount()).isZero();
        assertThatThrownBy(() -> orderService.placeOrder(userId, productId))
                .isInstanceOf(IllegalStateException.class);
        assertThat(orderCount()).isOne();
    }

    @Test
    void placeOrder_lockedUser_rejectsOrder() {
        jdbc.update("UPDATE users SET status = 'LOCKED' WHERE id = ?", userId);
        assertOrderRejected();
    }

    @Test
    void placeOrder_draftProduct_rejectsOrder() {
        jdbc.update("UPDATE products SET status = 'DRAFT' WHERE id = ?", productId);
        assertOrderRejected();
    }

    @Test
    void placeOrder_missingDownloadUpdate_rollsBackOrder() throws SQLException {
        doReturn(Optional.empty()).when(productsQueries).incrementDownloadCount(productId);

        assertThatThrownBy(() -> orderService.placeOrder(userId, productId))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Unable to update the download count");
        assertThat(orderCount()).isZero();
        assertThat(downloadCount()).isZero();
    }

    @Test
    void placeOrder_checkedSqlException_rollsBackOrder() throws SQLException {
        // Keep the database transaction valid to verify Spring's rollbackFor rule.
        SQLException failure = new SQLException("Download update failed");
        doThrow(failure).when(productsQueries).incrementDownloadCount(productId);

        assertThatThrownBy(() -> orderService.placeOrder(userId, productId)).isSameAs(failure);
        assertThat(orderCount()).isZero();
        assertThat(downloadCount()).isZero();
    }

    @Test
    void placeOrder_concurrentRequests_completeOnlyOneOrder() throws Exception {
        var start = new CyclicBarrier(2);
        Callable<Boolean> request = () -> {
            start.await(5, TimeUnit.SECONDS);
            try {
                orderService.placeOrder(userId, productId);
                return true;
            } catch (IllegalStateException rejected) {
                assertThat(rejected).hasMessageContaining("Unable to create the order");
                return false;
            }
        };

        try (var pool = Executors.newFixedThreadPool(2)) {
            var first = pool.submit(request);
            var second = pool.submit(request);
            assertThat(first.get(15, TimeUnit.SECONDS)).isNotEqualTo(second.get(15, TimeUnit.SECONDS));
        }
        assertThat(orderCount()).isOne();
        assertThat(downloadCount()).isOne();
    }

    private void assertOrderRejected() {
        assertThatThrownBy(() -> orderService.placeOrder(userId, productId))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Unable to create the order");
        assertThat(orderCount()).isZero();
        assertThat(downloadCount()).isZero();
    }

    private void assertOrder(UUID orderId, String status, long amount) {
        var order = jdbc.queryForMap("SELECT * FROM orders WHERE id = ?", orderId);
        assertThat(order).containsEntry("user_id", userId)
                .containsEntry("product_id", productId)
                .containsEntry("amount", amount)
                .containsEntry("status", status);
        assertThat(order.get("completed_at") != null).isEqualTo(status.equals("COMPLETED"));
        assertThat(order.get("expires_at") != null).isEqualTo(status.equals("PENDING"));
    }

    private int orderCount() {
        return jdbc.queryForObject("SELECT count(*) FROM orders WHERE user_id = ? AND product_id = ?",
                Integer.class, userId, productId);
    }

    private int downloadCount() {
        return jdbc.queryForObject("SELECT download_count FROM products WHERE id = ?", Integer.class, productId);
    }
}
