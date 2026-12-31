package com.febspace.order.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.febspace.db.LedgerTransactionsQueries;
import com.febspace.db.ProductsQueries;
import com.febspace.identity.internal.AuthService;
import com.febspace.order.internal.OrderService;
import com.febspace.payment.internal.PaymentService;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest(properties = "febspace.order.cleanup.enabled=false")
@AutoConfigureMockMvc
@Transactional
class OrderDownloadTest {

    private static final String SCHEMA = "download_test_" + UUID.randomUUID().toString().replace("-", "");
    private static final String URL = "/api/v1/orders/{id}/download";
    private static final byte[] CONTENT = {0, 1, 2, 3, -1};

    @TempDir static Path temp;
    @Autowired private MockMvc mvc;
    @Autowired private AuthService auth;
    @Autowired private OrderService orders;
    @Autowired private ProductsQueries products;
    @Autowired private PaymentService payments;
    @Autowired private LedgerTransactionsQueries ledger;
    @Autowired private JdbcTemplate jdbc;

    private UUID buyer;
    private UUID product;
    private String token;

    @DynamicPropertySource
    static void configure(DynamicPropertyRegistry properties) {
        properties.add("spring.flyway.schemas", () -> SCHEMA);
        properties.add("spring.flyway.default-schema", () -> SCHEMA);
        properties.add("spring.datasource.hikari.schema", () -> SCHEMA);
        properties.add("febspace.storage.private-dir", () -> temp.resolve("private").toString());
    }

    @AfterAll
    static void removeSchema(@Autowired JdbcTemplate jdbc) {
        jdbc.execute("DROP SCHEMA " + SCHEMA + " CASCADE");
    }

    @BeforeEach
    void setUp() throws Exception {
        Path directory = Files.createDirectories(temp.resolve("private/books"));
        Files.write(directory.resolve("guide.pdf"), CONTENT);
        buyer = auth.register("buyer@example.org", "password", "Buyer");
        token = "Bearer " + auth.login("buyer@example.org", "password");
        product = products.createProduct("Guide", "guide", "Sample", "TECH", 0, null, null,
                "private/books/guide.pdf", "PUBLISHED").orElseThrow().id();
    }

    private ResultActions download(UUID order) throws Exception {
        return mvc.perform(get(URL, order).header(HttpHeaders.AUTHORIZATION, token));
    }

    @Test
    void ownerCanDownloadAfterArchiving() throws Exception {
        UUID order = orders.placeOrder(buyer, product);
        jdbc.update("UPDATE products SET status = 'ARCHIVED' WHERE id = ?", product);
        download(order).andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_OCTET_STREAM))
                .andExpect(content().bytes(CONTENT))
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "no-store"))
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, containsString("attachment")))
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, containsString("guide.pdf")))
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, not(containsString("private/"))));
    }

    @Test
    void paidOrderLosesAccessAfterRefund() throws Exception {
        jdbc.update("UPDATE products SET price = 59000 WHERE id = ?", product);
        UUID order = orders.placeOrder(buyer, product);
        payments.confirmPayment(payments.getPayment(order).payosOrderCode(), 59000, "TX-1", "{}");
        download(order).andExpect(status().isOk()).andExpect(content().bytes(CONTENT));
        ledger.createLedgerEntry(null, order, "REFUND", "Refund").orElseThrow();
        download(order).andExpect(status().isForbidden());
    }

    @Test
    void pendingOrderCannotDownload() throws Exception {
        jdbc.update("UPDATE products SET price = 59000 WHERE id = ?", product);
        download(orders.placeOrder(buyer, product)).andExpect(status().isForbidden());
    }

    @Test
    void cancelledOrderDoesNotInheritAnotherOrdersAccess() throws Exception {
        jdbc.update("UPDATE products SET price = 59000 WHERE id = ?", product);
        UUID cancelled = orders.placeOrder(buyer, product);
        jdbc.update("UPDATE orders SET status = 'CANCELLED' WHERE id = ?", cancelled);
        jdbc.update("UPDATE products SET price = 0 WHERE id = ?", product);
        orders.placeOrder(buyer, product);
        download(cancelled).andExpect(status().isForbidden());
    }

    @Test
    void anonymousAndOtherBuyersCannotDownload() throws Exception {
        UUID order = orders.placeOrder(buyer, product);
        mvc.perform(get(URL, order)).andExpect(status().isUnauthorized());
        UUID other = auth.register("other@example.org", "password", "Other");
        orders.placeOrder(other, product);
        token = "Bearer " + auth.login("other@example.org", "password");
        download(order).andExpect(status().isNotFound());
    }

    @Test
    void accountLockedAfterLoginCannotDownload() throws Exception {
        UUID order = orders.placeOrder(buyer, product);
        jdbc.update("UPDATE users SET status = 'LOCKED' WHERE id = ?", buyer);
        download(order).andExpect(status().isForbidden());
    }

    @Test
    void missingFilesAndPathsOutsideStorageAreNotExposed() throws Exception {
        UUID order = orders.placeOrder(buyer, product);
        Path outside = Files.writeString(temp.resolve("outside.txt"), "not for download");
        Files.createSymbolicLink(temp.resolve("private/link"), outside);
        Files.createSymbolicLink(temp.resolve("private/dir"), temp);
        for (String key : new String[]{"private/missing.pdf", "private/../outside.txt", outside.toString(),
                "private/link", "private/dir/outside.txt", "private/books"}) {
            jdbc.update("UPDATE products SET storage_key = ? WHERE id = ?", key, product);
            download(order).andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.message").value("File not found."));
        }
    }
}
