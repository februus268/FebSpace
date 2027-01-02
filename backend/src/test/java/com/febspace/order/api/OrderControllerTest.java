package com.febspace.order.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static com.febspace.common.FrontendRequests.get;
import static com.febspace.common.FrontendRequests.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.febspace.identity.internal.AuthService;
import com.febspace.payment.internal.PayOSGateway;
import java.sql.SQLException;
import java.util.UUID;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest(properties = {"febspace.order.cleanup.enabled=false", "spring.mail.host=localhost",
        "spring.mail.username=test@example.test", "febspace.resend.api-key="})
@AutoConfigureMockMvc
@Transactional
class OrderControllerTest {

    private static final String SCHEMA = "order_api_test_" + UUID.randomUUID().toString().replace("-", "");
    private static final String ORDERS = "/api/v1/orders";
    private UUID productId;
    private String token;
    private String buyerEmail;

    @MockitoBean
    private PayOSGateway gateway;

    @Autowired
    private MockMvc mvc;

    @Autowired
    private AuthService auth;

    @Autowired
    private JdbcTemplate jdbc;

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
    void setUp() throws SQLException {
        when(gateway.checkout(anyLong(), eq(59000L), anyLong(), anyBoolean()))
                .thenReturn(new PayOSGateway.Link("https://example.org/checkout", "test-qr"));
        productId = jdbc.queryForObject("""
                INSERT INTO products (title, slug, description, category, price, storage_key, status)
                VALUES ('Guide', ?, 'Sample', 'TECH', 59000, 'private/guide', 'PUBLISHED') RETURNING id
                """, UUID.class, UUID.randomUUID().toString());
        buyerEmail = UUID.randomUUID() + "@example.org";
        token = login(buyerEmail, "CUSTOMER");
    }

    private String login(String email, String role) throws SQLException {
        String password = UUID.randomUUID().toString();
        UUID id = auth.register(email, password, "Buyer");
        jdbc.update("UPDATE users SET role = ? WHERE id = ?", role, id);
        return "Bearer " + auth.login(email, password);
    }

    private String body() {
        return "{\"productId\":\"" + productId + "\"}";
    }

    @Test
    void trackingIsScopedToBuyerAndReportsOnlyRecordedEvents() throws Exception {
        UUID id = UUID.fromString(createOrder());
        String code = jdbc.queryForObject("SELECT order_code FROM orders WHERE id = ?", String.class, id);
        String path = ORDERS + "/track/" + code.toLowerCase(java.util.Locale.ROOT);
        mvc.perform(get(path).header(HttpHeaders.AUTHORIZATION, token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.orderCode").value(code))
                .andExpect(jsonPath("$.data.productTitle").value("Guide"))
                .andExpect(jsonPath("$.data.amount").value(59000))
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andExpect(jsonPath("$.data.createdAt").exists())
                .andExpect(jsonPath("$.data.paidAt").doesNotExist())
                .andExpect(jsonPath("$.data.deliveredAt").doesNotExist())
                .andExpect(jsonPath("$.data.payment").doesNotExist());
        String other = login(UUID.randomUUID() + "@example.org", "CUSTOMER");
        mvc.perform(get(path).header(HttpHeaders.AUTHORIZATION, other)).andExpect(status().isNotFound());
        mvc.perform(get(ORDERS + "/track/unknown").header(HttpHeaders.AUTHORIZATION, token))
                .andExpect(status().isNotFound());
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
    }

    @Test
    void freeOrderTracksEmailWithoutInventingPayment() throws Exception {
        jdbc.update("UPDATE products SET price = 0 WHERE id = ?", productId);
        mvc.perform(post(ORDERS).header(HttpHeaders.AUTHORIZATION, token)
                .contentType(MediaType.APPLICATION_JSON).content(body())).andExpect(status().isCreated());
        String code = jdbc.queryForObject("UPDATE orders SET delivered_at = clock_timestamp() WHERE product_id = ? RETURNING order_code",
                String.class, productId);
        mvc.perform(get(ORDERS + "/track/" + code).header(HttpHeaders.AUTHORIZATION, token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("COMPLETED"))
                .andExpect(jsonPath("$.data.completedAt").exists())
                .andExpect(jsonPath("$.data.paidAt").doesNotExist())
                .andExpect(jsonPath("$.data.deliveredAt").exists());
    }

    private String createOrder() throws Exception {
        mvc.perform(post(ORDERS).header(HttpHeaders.AUTHORIZATION, token)
                        .contentType(MediaType.APPLICATION_JSON).content(body()))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.status").value("PENDING"))
                .andExpect(jsonPath("$.data.payment.qrCode").value("test-qr"))
                .andExpect(jsonPath("$.data.payment.payosOrderCode").isNumber())
                .andExpect(jsonPath("$.data.amount").value(59000)).andExpect(jsonPath("$.data.expiresAt").exists());
        return jdbc.queryForObject("SELECT id FROM orders WHERE product_id = ?", UUID.class, productId).toString();
    }

    @Test
    void changedPriceHidesOldLinkAndCreatesNewPaymentOnlyOnce() throws Exception {
        var id = UUID.fromString(createOrder());
        long oldCode = jdbc.queryForObject("SELECT payos_order_code FROM payments WHERE order_id = ?", Long.class, id);
        jdbc.update("UPDATE products SET price = 62000 WHERE id = ?", productId);
        when(gateway.checkout(anyLong(), eq(62000L), anyLong(), eq(false)))
                .thenReturn(new PayOSGateway.Link("https://example.org/new", "new-qr"));
        for (String path : new String[]{"/product/" + productId, "/" + id}) {
            mvc.perform(get(ORDERS + path).header(HttpHeaders.AUTHORIZATION, token))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data.currentPrice").value(62000))
                    .andExpect(jsonPath("$.data.payment.qrCode").doesNotExist())
                    .andExpect(jsonPath("$.data.payment.checkoutUrl").doesNotExist());
        }
        mvc.perform(post(ORDERS).header(HttpHeaders.AUTHORIZATION, token)
                        .contentType(MediaType.APPLICATION_JSON).content(body()))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.amount").value(62000))
                .andExpect(jsonPath("$.data.payment.qrCode").value("new-qr"));
        mvc.perform(post(ORDERS).header(HttpHeaders.AUTHORIZATION, token)
                        .contentType(MediaType.APPLICATION_JSON).content(body()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.amount").value(62000));
        verify(gateway).retireUnpaidLink(oldCode, 59000L);
        verify(gateway).checkout(longThat(code -> code != oldCode), eq(62000L), anyLong(), eq(false));
        assertThat(jdbc.queryForObject("SELECT status FROM orders WHERE id = ?", String.class, id)).isEqualTo("CANCELLED");
        assertThat(jdbc.queryForObject("SELECT status FROM payments WHERE order_id = ?", String.class, id)).isEqualTo("FAILED");
    }

    @Test
    void changedToFreeRetiresOldLinkAndCompletesWithoutAnotherPayment() throws Exception {
        createOrder();
        jdbc.update("UPDATE products SET price = 0 WHERE id = ?", productId);
        mvc.perform(post(ORDERS).header(HttpHeaders.AUTHORIZATION, token)
                        .contentType(MediaType.APPLICATION_JSON).content(body()))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.status").value("COMPLETED"))
                .andExpect(jsonPath("$.data.amount").value(0)).andExpect(jsonPath("$.data.payment").doesNotExist());
        verify(gateway).retireUnpaidLink(anyLong(), eq(59000L));
    }

    @Test
    void pendingOrderIsResumedAndVisibleToItsOwner() throws Exception {
        String id = createOrder();
        mvc.perform(post(ORDERS).header(HttpHeaders.AUTHORIZATION, token)
                        .contentType(MediaType.APPLICATION_JSON).content(body()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.id").value(id));
        verify(gateway).checkout(anyLong(), eq(59000L), anyLong(), eq(false));
        verifyNoMoreInteractions(gateway);
        mvc.perform(get(ORDERS).header(HttpHeaders.AUTHORIZATION, token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].id").value(id))
                .andExpect(jsonPath("$.data[0].productTitle").value("Guide"))
                .andExpect(jsonPath("$.data[0].refunded").value(false));
        mvc.perform(get(ORDERS + "/" + id).header(HttpHeaders.AUTHORIZATION, token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.productId").value(productId.toString()));
    }

    @Test
    void checkoutAndAdminViewsAreScoped() throws Exception {
        String id = createOrder();
        Long code = jdbc.queryForObject("SELECT payos_order_code FROM payments WHERE order_id = ?",
                Long.class, UUID.fromString(id));
        String other = login("second@example.org", "CUSTOMER");
        mvc.perform(get(ORDERS + "/payment/" + code).header(HttpHeaders.AUTHORIZATION, other))
                .andExpect(status().isNotFound());
        mvc.perform(get(ORDERS + "/payment/" + code).header(HttpHeaders.AUTHORIZATION, token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.id").value(id));
        mvc.perform(get(ORDERS + "/product/" + productId).header(HttpHeaders.AUTHORIZATION, token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.productTitle").value("Guide"));
        String admin = login("owner@example.org", "ADMIN");
        for (String path : new String[]{"products", "orders", "customers", "ledger", "ledger/balance", "revenue"}) {
            String url = "/api/v1/admin/" + path;
            mvc.perform(get(url).header(HttpHeaders.AUTHORIZATION, token)).andExpect(status().isForbidden());
            mvc.perform(get(url).header(HttpHeaders.AUTHORIZATION, admin)).andExpect(status().isOk());
        }
        jdbc.update("UPDATE users SET status='LOCKED' WHERE email='owner@example.org'");
        mvc.perform(get("/api/v1/admin/orders").header(HttpHeaders.AUTHORIZATION, admin))
                .andExpect(status().isForbidden());
    }

    @Test
    void operationsAreAdminOnlyAndAudited(@Autowired com.febspace.common.operations.Operations operations,
            @Autowired com.febspace.payment.internal.PaymentService payments) throws Exception {
        String base = "/api/v1/admin/operations/";
        String admin = login("ops@example.org", "ADMIN");
        mvc.perform(get(base + "failed").header(HttpHeaders.AUTHORIZATION, token)).andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/telemetry").contentType(MediaType.APPLICATION_JSON)
                .content("{\"page\":\"product\",\"metric\":\"LCP\",\"value\":1200}")).andExpect(status().isOk());
        mvc.perform(post("/api/v1/telemetry").contentType(MediaType.APPLICATION_JSON)
                .content("{\"page\":\"private-url\",\"metric\":\"LCP\",\"value\":1}")).andExpect(status().isBadRequest());
        mvc.perform(get(base+"browser").header(HttpHeaders.AUTHORIZATION, admin))
                .andExpect(jsonPath("$.data[0].mean").value(1200));
        UUID order = UUID.fromString(createOrder());
        long code = jdbc.queryForObject("SELECT payos_order_code FROM payments WHERE order_id=?",Long.class,order);
        operations.alert(code, "Signed webhook");
        operations.alert(code, "Signed webhook");
        UUID alert = jdbc.queryForObject("SELECT id FROM payment_alerts WHERE provider_code=?", UUID.class, code);
        mvc.perform(post(base+"acknowledge/"+alert).header(HttpHeaders.AUTHORIZATION,admin)).andExpect(status().isOk());
        assertThat(jdbc.queryForObject("SELECT status FROM orders WHERE id=?",String.class,order)).isEqualTo("PENDING");
        payments.confirmPayment(code,59000,"ops-test","{}");
        UUID job = jdbc.queryForObject("UPDATE delivery_jobs SET state='FAILED' WHERE order_id=? RETURNING job_id",UUID.class,order);
        mvc.perform(get(base+"failed").header(HttpHeaders.AUTHORIZATION,admin)).andExpect(jsonPath("$.data[0].id").value(job.toString()));
        mvc.perform(post(base+"retry/"+job).header(HttpHeaders.AUTHORIZATION,token)).andExpect(status().isForbidden());
        mvc.perform(post(base+"retry/"+job).header(HttpHeaders.AUTHORIZATION,admin)).andExpect(status().isOk());
        mvc.perform(post(base+"retry/"+job).header(HttpHeaders.AUTHORIZATION,admin)).andExpect(status().isConflict());
        mvc.perform(get(base+"audit").header(HttpHeaders.AUTHORIZATION,admin)).andExpect(jsonPath("$.data[0].target").value(job.toString()));
    }

    @Test
    void anotherCustomerCannotReadTheOrder() throws Exception {
        String id = createOrder();
        String other = login("other@example.org", "CUSTOMER");
        mvc.perform(get(ORDERS).header(HttpHeaders.AUTHORIZATION, other))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data").isEmpty());
        mvc.perform(get(ORDERS + "/" + id).header(HttpHeaders.AUTHORIZATION, other))
                .andExpect(status().isNotFound()).andExpect(jsonPath("$.status").value(404));
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void gatewayFailureLeavesACommittedPaymentThatCanBeResumed() throws Exception {
        doAnswer(call -> {
            assertThat(TransactionSynchronizationManager.isActualTransactionActive()).isFalse();
            boolean resume = call.getArgument(3);
            if (!resume) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
            }
            return new PayOSGateway.Link("https://example.org/checkout", "test-qr");
        }).when(gateway).checkout(anyLong(), eq(59000L), anyLong(), anyBoolean());

        mvc.perform(post(ORDERS).header(HttpHeaders.AUTHORIZATION, token)
                        .contentType(MediaType.APPLICATION_JSON).content(body()))
                .andExpect(status().isServiceUnavailable());

        long code = jdbc.queryForObject("""
                SELECT p.payos_order_code FROM payments p JOIN orders o ON o.id = p.order_id
                WHERE o.product_id = ? AND o.status = 'PENDING' AND p.status = 'PENDING'
                """, Long.class, productId);
        mvc.perform(post(ORDERS).header(HttpHeaders.AUTHORIZATION, token)
                        .contentType(MediaType.APPLICATION_JSON).content(body()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.payment.payosOrderCode").value(code))
                .andExpect(jsonPath("$.data.payment.checkoutUrl").value("https://example.org/checkout"));
        verify(gateway).checkout(eq(code), eq(59000L), anyLong(), eq(true));
        var saved = jdbc.queryForMap("""
                SELECT l.checkout_url, l.qr_code FROM payment_links l
                JOIN payments p ON p.id = l.payment_id WHERE p.payos_order_code = ?
                """, code);
        assertThat(saved).containsEntry("checkout_url", "https://example.org/checkout")
                .containsEntry("qr_code", "test-qr");
    }

    @Test
    void expiredOrderIsNotResumed() throws Exception {
        createOrder();
        jdbc.update("UPDATE orders SET created_at = now() - interval '16 minutes', expires_at = now() WHERE product_id = ?", productId);
        mvc.perform(post(ORDERS).header(HttpHeaders.AUTHORIZATION, token)
                        .contentType(MediaType.APPLICATION_JSON).content(body()))
                .andExpect(status().isConflict());
    }

    @Test
    void freeOrderIsCompletedOnlyOnce() throws Exception {
        jdbc.update("UPDATE products SET price = 0 WHERE id = ?", productId);
        mvc.perform(post(ORDERS).header(HttpHeaders.AUTHORIZATION, token)
                        .contentType(MediaType.APPLICATION_JSON).content(body()))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.status").value("COMPLETED"));
        mvc.perform(post(ORDERS).header(HttpHeaders.AUTHORIZATION, token)
                        .contentType(MediaType.APPLICATION_JSON).content(body()))
                .andExpect(status().isConflict());
    }

    @Test
    void onlyActiveCustomersCanPlaceOrders() throws Exception {
        mvc.perform(post(ORDERS).contentType(MediaType.APPLICATION_JSON).content(body()))
                .andExpect(status().isUnauthorized());
        mvc.perform(post(ORDERS).header(HttpHeaders.AUTHORIZATION, login("admin@example.org", "ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON).content(body()))
                .andExpect(status().isForbidden());
        jdbc.update("UPDATE users SET status = 'LOCKED' WHERE email = ?", buyerEmail);
        mvc.perform(post(ORDERS).header(HttpHeaders.AUTHORIZATION, token)
                        .contentType(MediaType.APPLICATION_JSON).content(body()))
                .andExpect(status().isForbidden());
    }

    @Test
    void invalidRequestsAreRejected() throws Exception {
        mvc.perform(post(ORDERS).header(HttpHeaders.AUTHORIZATION, token)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
        mvc.perform(get(ORDERS).param("limit", "101").header(HttpHeaders.AUTHORIZATION, token))
                .andExpect(status().isBadRequest());
    }

    @Test
    void reconcilesMissingWebhookOnce(@Autowired com.febspace.payment.internal.Reconciliation reconciliation)
            throws Exception {
        UUID id = UUID.fromString(createOrder());
        long code = jdbc.queryForObject("""
                UPDATE payments SET created_at=now()-interval '2 minutes' WHERE order_id=? RETURNING payos_order_code
                """,Long.class,id);
        when(gateway.paidTransaction(code,59000L)).thenReturn(new PayOSGateway.Notification(code,59000L,"ref-"+id));
        reconciliation.poll();
        reconciliation.check(code,59000L);
        assertThat(jdbc.queryForObject("SELECT status FROM orders WHERE id=?",String.class,id)).isEqualTo("COMPLETED");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM ledger_transactions WHERE order_id=?",Integer.class,id)).isOne();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM delivery_jobs WHERE order_id=?",Integer.class,id)).isOne();
    }

    private org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder put(String path) {
        return org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put(path)
                .header("X-FebSpace-Key","a".repeat(64)).header(HttpHeaders.AUTHORIZATION,token)
                .contentType(MediaType.APPLICATION_JSON);
    }

    @Test
    void wishlistAndHistoryArePrivateDeduplicatedAndPublishedOnly() throws Exception {
        String other = login("other@example.org","CUSTOMER");
        for (String path : new String[]{"/api/v1/me/wishlist","/api/v1/me/recent"}) {
            mvc.perform(get(path)).andExpect(status().isUnauthorized());
            for (int i=0;i<2;i++) mvc.perform(put(path+"/"+productId)).andExpect(status().isOk());
            mvc.perform(get(path).header(HttpHeaders.AUTHORIZATION,token))
                    .andExpect(jsonPath("$.data.length()").value(1))
                    .andExpect(jsonPath("$.data[0].storageKey").doesNotExist());
            mvc.perform(get(path).header(HttpHeaders.AUTHORIZATION,other)).andExpect(jsonPath("$.data.length()").value(0));
        }
        jdbc.update("UPDATE products SET status='ARCHIVED' WHERE id=?",productId);
        mvc.perform(get("/api/v1/me/wishlist").header(HttpHeaders.AUTHORIZATION,token))
                .andExpect(jsonPath("$.data.length()").value(0));
        mvc.perform(put("/api/v1/me/recent/"+productId)).andExpect(status().isNotFound());
    }

    @Test
    void relatedAndSeoExcludeDraftsAndPrivateFields() throws Exception {
        jdbc.update("UPDATE products SET status='ARCHIVED' WHERE id<>?",productId);
        jdbc.update("""
                INSERT INTO products(title,slug,description,category,price,storage_key,status)
                VALUES ('Hidden','hidden','Example','TECH',0,'secret','DRAFT'),
                       ('Other','other','Example','TECH',0,'secret','PUBLISHED'),
                       ('Career','career','Example','CAREER',0,'secret','PUBLISHED')
                """);
        String path="/api/v1/products/"+productId;
        mvc.perform(get(path+"/related")).andExpect(status().isOk()).andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].slug").value("other"))
                .andExpect(jsonPath("$.data[0].storageKey").doesNotExist());
        mvc.perform(get("/api/v1/products/seo/index")).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(3));
        mvc.perform(get(path+"/seo")).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.jsonLd.offers.price").value(59000))
                .andExpect(jsonPath("$.data.jsonLd.aggregateRating").doesNotExist());
        jdbc.update("UPDATE products SET status='DRAFT' WHERE id=?",productId);
        mvc.perform(get(path+"/seo")).andExpect(status().isNotFound());
        mvc.perform(get(path+"/related")).andExpect(status().isNotFound());
    }

    @Test
    void receiptRequiresAnUnrefundedPurchaseByTheCaller(
            @Autowired com.febspace.payment.internal.PaymentService payments) throws Exception {
        UUID id = UUID.fromString(createOrder());
        String path = ORDERS + "/" + id + "/receipt";
        mvc.perform(get(path).header(HttpHeaders.AUTHORIZATION, token)).andExpect(status().isNotFound());
        long code = jdbc.queryForObject("SELECT payos_order_code FROM payments WHERE order_id=?", Long.class, id);
        payments.confirmPayment(code, 59000, "receipt-ref", "{}");
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
        String other = login(UUID.randomUUID() + "@example.org", "CUSTOMER");
        mvc.perform(get(path).header(HttpHeaders.AUTHORIZATION, other)).andExpect(status().isNotFound());
        var pdf = mvc.perform(get(path).header(HttpHeaders.AUTHORIZATION, token))
                .andExpect(status().isOk()).andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "private, no-store"))
                .andReturn().getResponse().getContentAsByteArray();
        assertThat(pdf).startsWith("%PDF".getBytes(java.nio.charset.StandardCharsets.US_ASCII));
        jdbc.update("INSERT INTO ledger_transactions(order_id,entry_type,description) VALUES (?,'REFUND','Test')", id);
        mvc.perform(get(path).header(HttpHeaders.AUTHORIZATION, token)).andExpect(status().isNotFound());
    }

    @Test
    void onlyOwnersCanReviewAndRefundsRemoveRatings(@Autowired com.febspace.payment.internal.PaymentService payments)
            throws Exception {
        String path="/api/v1/me/reviews/"+productId;
        String read="/api/v1/products/"+productId+"/reviews";
        String review="{\"rating\":5,\"body\":\"Very useful\"}";
        UUID id=UUID.fromString(createOrder());
        mvc.perform(put(path).content(review)).andExpect(status().isForbidden());
        long code=jdbc.queryForObject("SELECT payos_order_code FROM payments WHERE order_id=?",Long.class,id);
        payments.confirmPayment(code,59000,"review-ref","{}");
        mvc.perform(put(path).content("{\"rating\":6,\"body\":\"Test\"}")).andExpect(status().isBadRequest());
        mvc.perform(put(path).content(review)).andExpect(status().isOk());
        mvc.perform(put(path).content(review.replace("5","4"))).andExpect(status().isOk());
        mvc.perform(get(path).header(HttpHeaders.AUTHORIZATION,token)).andExpect(jsonPath("$.data.rating").value(4));
        mvc.perform(get("/api/v1/me/library").header(HttpHeaders.AUTHORIZATION,token))
                .andExpect(jsonPath("$.data[0].orderId").value(id.toString()))
                .andExpect(jsonPath("$.data[0].storageKey").doesNotExist());
        mvc.perform(get(read+"?stars=5")).andExpect(jsonPath("$.data.items").isEmpty())
                .andExpect(jsonPath("$.data.distribution[0].total").value(1));
        mvc.perform(get(read)).andExpect(jsonPath("$.data.reviewCount").value(1))
                .andExpect(jsonPath("$.data.ratingValue").value(4))
                .andExpect(jsonPath("$.data.items[0].email").doesNotExist());
        jdbc.update("INSERT INTO ledger_transactions(order_id,entry_type,description) VALUES (?,'REFUND','Test')",id);
        mvc.perform(get("/api/v1/me/library").header(HttpHeaders.AUTHORIZATION,token))
                .andExpect(jsonPath("$.data").isEmpty());
        mvc.perform(get(read)).andExpect(jsonPath("$.data.reviewCount").value(0));
        mvc.perform(put(path).content(review)).andExpect(status().isForbidden());
    }

    @Test
    void discountedAmountMatchesPaymentAndLedgerAndAdminAnalytics(
            @Autowired com.febspace.payment.internal.PaymentService payments) throws Exception {
        String admin=login("store@example.org","ADMIN");
        String report="/api/v1/admin/analytics";
        mvc.perform(get(report).header(HttpHeaders.AUTHORIZATION,token)).andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/admin/vouchers").header(HttpHeaders.AUTHORIZATION,admin)
                .contentType(MediaType.APPLICATION_JSON).content("""
                {"code":"save20","percentOff":20,"maxUses":1,"expiresAt":"2099-01-01T00:00:00Z"}
                """)).andExpect(status().isOk());
        when(gateway.checkout(anyLong(),eq(47200L),anyLong(),anyBoolean()))
                .thenReturn(new PayOSGateway.Link("https://example.org/discount","discount-qr"));
        String request="{\"productId\":\""+productId+"\",\"voucherCode\":\"SAVE20\"}";
        for (int i=0;i<2;i++) {
            mvc.perform(post(ORDERS).header(HttpHeaders.AUTHORIZATION,token)
                    .contentType(MediaType.APPLICATION_JSON).content(request))
                    .andExpect(status().is2xxSuccessful()).andExpect(jsonPath("$.data.amount").value(47200))
                    .andExpect(jsonPath("$.data.currentPrice").value(47200))
                    .andExpect(jsonPath("$.data.voucher.listPrice").value(59000))
                    .andExpect(jsonPath("$.data.payment.qrCode").value("discount-qr"));
        }
        verify(gateway,times(1)).checkout(anyLong(),eq(47200L),anyLong(),eq(false));
        long code=jdbc.queryForObject("SELECT payos_order_code FROM payments WHERE amount=47200",Long.class);
        payments.confirmPayment(code,47200,"discount-ref","{}");
        mvc.perform(get(report).header(HttpHeaders.AUTHORIZATION,admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.netRevenue").value(47200))
                .andExpect(jsonPath("$.data.discounts[0].savings").value(11800));
        mvc.perform(get("/api/v1/admin/vouchers").header(HttpHeaders.AUTHORIZATION,admin))
                .andExpect(jsonPath("$.data[0].redeemed").value(1));
    }
    @Test
    void onlyPublishedReplacementsAreAvailableToOwners(@Autowired com.febspace.store.Editions editions) throws Exception {
        jdbc.update("UPDATE products SET price=0 WHERE id=?",productId);
        mvc.perform(post(ORDERS).header(HttpHeaders.AUTHORIZATION,token).contentType(MediaType.APPLICATION_JSON)
                .content(body())).andExpect(status().isCreated());
        UUID order=jdbc.queryForObject("SELECT id FROM orders WHERE product_id=?",UUID.class,productId);
        jdbc.update("UPDATE products SET storage_key='second.pdf' WHERE id=?",productId);
        jdbc.update("UPDATE products SET storage_key='draft.pdf',status='DRAFT' WHERE id=?",productId);
        assertThat(editions.assets(productId,null).getFirst().key()).isEqualTo("second.pdf");
        assertThat(editions.assets(productId,1).getFirst().key()).isEqualTo("private/guide");
        String path=ORDERS+"/"+order+"/editions";
        mvc.perform(get(path).header(HttpHeaders.AUTHORIZATION,token))
                .andExpect(jsonPath("$.data.versions[0].version").value(2))
                .andExpect(jsonPath("$.data.versions[0].storageKey").doesNotExist());
        mvc.perform(get(path).header(HttpHeaders.AUTHORIZATION,login("different@example.test","CUSTOMER")))
                .andExpect(status().isNotFound());
        jdbc.update("UPDATE products SET status='PUBLISHED' WHERE id=?",productId);
        UUID other=jdbc.queryForObject("""
                INSERT INTO products(title,slug,description,category,price,storage_key,status)
                VALUES ('Extra','extra','Extra','TECH',5000,'extra.pdf','PUBLISHED') RETURNING id
                """,UUID.class);
        mvc.perform(post("/api/v1/admin/bundles").header(HttpHeaders.AUTHORIZATION,login("bundle@example.test","ADMIN"))
                .contentType(MediaType.APPLICATION_JSON).content("""
                {"title":"Pair","slug":"pair","description":"Two","price":4000,"items":["%s","%s"]}
                """.formatted(productId,other))).andExpect(status().isOk());
        UUID bundle=jdbc.queryForObject("SELECT id FROM products WHERE slug='pair' AND status='DRAFT'",UUID.class);
        jdbc.update("UPDATE products SET status='PUBLISHED' WHERE id=?",bundle);
        assertThat(editions.assets(bundle,null)).hasSize(2);
    }

    @Test
    void referralsAndFunnelAreScopedToValidPurchases(
            @Autowired com.febspace.payment.internal.PaymentService payments) throws Exception {
        String admin=login("growth@example.test","ADMIN");
        UUID partner=auth.register("partner@example.test",UUID.randomUUID().toString(),"Partner");
        UUID ref=jdbc.queryForObject("INSERT INTO growth_accounts(user_id) VALUES(?) RETURNING code",UUID.class,partner);
        jdbc.update("INSERT INTO shopping_steps(buyer,product,stage) SELECT id,?,'view' FROM users WHERE email=?",productId,buyerEmail);
        mvc.perform(post("/api/v1/me/checkout/"+productId).header(HttpHeaders.AUTHORIZATION,token)).andExpect(status().isOk());
        String payload="{\"productId\":\""+productId+"\",\"referral\":\""+ref+"\"}";
        mvc.perform(post(ORDERS).header(HttpHeaders.AUTHORIZATION,token).contentType(MediaType.APPLICATION_JSON)
                .content(payload)).andExpect(status().isCreated());
        UUID order=jdbc.queryForObject("SELECT id FROM orders WHERE product_id=?",UUID.class,productId);
        long code=jdbc.queryForObject("SELECT payos_order_code FROM payments WHERE order_id=?",Long.class,order);
        payments.confirmPayment(code,59000,"partner-test","{}");
        mvc.perform(get("/api/v1/admin/growth").header(HttpHeaders.AUTHORIZATION,admin))
                .andExpect(jsonPath("$.data.partners[0].revenue").value(59000));
        mvc.perform(get("/api/v1/admin/analytics").header(HttpHeaders.AUTHORIZATION,admin))
                .andExpect(jsonPath("$.data.funnel.checkout").value(1));
        jdbc.update("INSERT INTO ledger_transactions(order_id,entry_type,description) VALUES (?,'REFUND','Test')",order);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM partner_conversions",Integer.class)).isZero();
    }

    @Test
    void outreachRequiresConsentAtSendTime(@Autowired com.febspace.common.operations.Operations metrics) throws Exception {
        String admin=login("campaign@example.test","ADMIN");
        UUID key=jdbc.queryForObject("""
                INSERT INTO growth_accounts(user_id,marketing,reminders,consent_updated)
                SELECT id,true,true,now()-interval '1 day' FROM users WHERE email=? RETURNING unsubscribe_key
                """,UUID.class,buyerEmail);
        String campaign="{\"id\":\""+UUID.randomUUID()+"\",\"subject\":\"News\",\"body\":\"Test\"}";
        for(int n=0;n<2;n++) mvc.perform(post("/api/v1/admin/growth/campaigns").header(HttpHeaders.AUTHORIZATION,admin)
                .contentType(MediaType.APPLICATION_JSON).content(campaign)).andExpect(status().isOk());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM outreach",Integer.class)).isOne();
        UUID order=UUID.fromString(createOrder());
        jdbc.update("UPDATE orders SET created_at=now()-interval '6 minutes' WHERE id=?",order);
        var mail=mock(com.febspace.common.operations.MailDelivery.class);
        when(mail.configured()).thenReturn(true);
        var worker=new com.febspace.store.Outreach(jdbc,mail,metrics);
        org.springframework.test.util.ReflectionTestUtils.setField(worker,"callback",java.net.URI.create("https://store.example.test/auth/callback"));
        jdbc.update("UPDATE outreach SET due=now()+interval '1 hour'");
        worker.run();
        worker.run();
        verify(mail,times(1)).send(eq(buyerEmail),anyString(),contains("/account/orders?view="+order),anyList(),anyString());
        mvc.perform(post("/api/v1/growth/unsubscribe/"+key)).andExpect(status().isOk());
        jdbc.update("UPDATE outreach SET due=now()");
        worker.run();
        assertThat(jdbc.queryForObject("SELECT state FROM outreach WHERE campaign IS NOT NULL",String.class)).isEqualTo("SKIPPED");
    }

}
