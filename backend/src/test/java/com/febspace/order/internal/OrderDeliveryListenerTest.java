package com.febspace.order.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.febspace.order.OrderCompletedEvent;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import com.febspace.product.internal.PrivateFileStorage;
import jakarta.mail.Multipart;
import org.mockito.ArgumentCaptor;
import java.util.Properties;
import java.util.UUID;
import net.datafaker.Faker;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

@SpringBootTest(properties = "febspace.order.cleanup.enabled=false")
class OrderDeliveryListenerTest {

    private static final String SCHEMA = "delivery_test_" + UUID.randomUUID().toString().replace("-", "");
    private final Faker faker = new Faker();

    private static final String KEY = "documents/example/guide.pdf";
    private static final byte[] CONTENT = {1, 2, 3, 4};

    @MockitoBean
    private PrivateFileStorage privateFileStorage;

    @Autowired
    private OrderDeliveryListener listener;

    @Autowired
    private JdbcTemplate jdbc;

    @MockitoBean
    private JavaMailSender mailSender;

    private UUID orderId;

    @DynamicPropertySource
    static void configureTestEnvironment(DynamicPropertyRegistry properties) {
        properties.add("spring.flyway.schemas", () -> SCHEMA);
        properties.add("spring.flyway.default-schema", () -> SCHEMA);
        properties.add("spring.datasource.hikari.schema", () -> SCHEMA);
    }

    @AfterAll
    static void removeTestSchema(@Autowired JdbcTemplate jdbc) {
        jdbc.execute("DROP SCHEMA " + SCHEMA + " CASCADE");
    }

    @BeforeEach
    void setUpCompletedOrder() throws Exception {
        when(mailSender.createMimeMessage()).thenAnswer(inv -> new MimeMessage(Session.getInstance(new Properties())));
        doNothing().when(mailSender).send(any(MimeMessage.class));

        when(privateFileStorage.loadAsBytes(KEY)).thenReturn(CONTENT);

        UUID userId = jdbc.queryForObject("""
                INSERT INTO users (email, password_hash, full_name)
                VALUES (?, 'unused', ?) RETURNING id
                """, UUID.class, faker.internet().safeEmailAddress(faker.internet().uuidv4()), faker.name().fullName());

        String slug = faker.internet().uuidv4();
        UUID productId = jdbc.queryForObject("""
                INSERT INTO products (title, slug, description, category, price, storage_key, status)
                VALUES (?, ?, ?, 'TECH', 59000, ?, 'PUBLISHED') RETURNING id
                """, UUID.class, faker.book().title(), slug, faker.lorem().sentence(), KEY);

        String orderCode = "FS-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        orderId = jdbc.queryForObject("""
                INSERT INTO orders (order_code, user_id, product_id, amount, status, completed_at, expires_at)
                VALUES (?, ?, ?, 59000, 'COMPLETED', now(), now() + interval '15 minutes') RETURNING id
                """, UUID.class, orderCode, userId, productId);
    }

    @Test
    void onOrderCompleted_deliversEmailOnceAndMarksDelivered() throws Exception {
        // First delivery attempt sends email and sets delivered_at.
        listener.onOrderCompleted(new OrderCompletedEvent(orderId));

        var sent = ArgumentCaptor.forClass(MimeMessage.class);
        verify(mailSender).send(sent.capture());
        verify(privateFileStorage).loadAsBytes(KEY);
        var parts = (Multipart) sent.getValue().getContent();
        assertThat(parts.getCount()).isEqualTo(3);
        assertThat(parts.getBodyPart(1).getFileName()).startsWith("Receipt-");
        assertThat(parts.getBodyPart(2).getFileName()).isEqualTo("guide.pdf");
        assertThat(parts.getBodyPart(2).getInputStream().readAllBytes()).isEqualTo(CONTENT);
        assertThat(jdbc.queryForObject("SELECT delivered_at FROM orders WHERE id = ?", Object.class, orderId))
                .isNotNull();

        // Duplicate event must be ignored to prevent duplicate emails.
        listener.onOrderCompleted(new OrderCompletedEvent(orderId));
        verify(mailSender, times(1)).send(any(MimeMessage.class));
    }

    @Test
    void onOrderCompleted_missingDocument_abortsDelivery() throws Exception {
        when(privateFileStorage.loadAsBytes(KEY)).thenThrow(new java.io.IOException("Missing document"));

        listener.onOrderCompleted(new OrderCompletedEvent(orderId));

        verify(mailSender, times(0)).send(any(MimeMessage.class));
        assertThat(jdbc.queryForObject("SELECT delivered_at FROM orders WHERE id = ?", Object.class, orderId))
                .isNull();
    }
}
