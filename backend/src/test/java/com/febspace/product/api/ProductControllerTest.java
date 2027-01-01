package com.febspace.product.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static com.febspace.common.FrontendRequests.get;
import static com.febspace.common.FrontendRequests.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.febspace.identity.internal.AuthService;
import java.sql.SQLException;
import java.util.UUID;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest(properties = "febspace.order.cleanup.enabled=false")
@AutoConfigureMockMvc
@Transactional
class ProductControllerTest {

    private static final String SCHEMA = "catalog_test_" + UUID.randomUUID().toString().replace("-", "");
    private static final String ADMIN_PRODUCTS = "/api/v1/admin/products";
    private static final String PRODUCTS = "/api/v1/products";
    private static final String BODY = """
            {"title":"SQL Guide","slug":"sql-guide","description":"Learn SQL","category":"TECH",
             "price":59000,"storageKey":"private/original.pdf","status":"PUBLISHED"}
            """;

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

    private String bearerToken(String role) throws SQLException {
        String email = "catalog@example.org";
        String password = UUID.randomUUID().toString();
        UUID user = auth.register(email, password, "Catalog User");
        jdbc.update("UPDATE users SET role = ? WHERE id = ?", role, user);
        return "Bearer " + auth.login(email, password);
    }

    @Test
    void directRequestsCannotAccessBackendEvenWithUserCredentials() throws Exception {
        String token = bearerToken("ADMIN");
        for (String path : new String[]{"/", PRODUCTS, "/api/v1/users/me", ADMIN_PRODUCTS,
                PRODUCTS + "/" + UUID.randomUUID() + "/media/preview", "/api/v1/admin/media/cover",
                "/swagger-ui/index.html", "/v3/api-docs", "/api/v1/payments/webhook"}) {
            mvc.perform(MockMvcRequestBuilders.get(path).header(HttpHeaders.AUTHORIZATION, token)
                            .header("Origin", "https://febspace.nvcongquyen.tech"))
                    .andExpect(status().isNotFound()).andExpect(content().string(""));
        }
        for (String path : new String[]{"/api/v1/auth/login", "/api/v1/auth/register", "/api/v1/auth/oauth/exchange"}) {
            mvc.perform(MockMvcRequestBuilders.post(path).header("X-FebSpace-Key", "b".repeat(64)))
                    .andExpect(status().isNotFound());
        }
    }

    @Test
    void browserCanStartOAuthOnlyForSupportedProviders() throws Exception {
        for (String provider : new String[]{"google", "github"}) {
            mvc.perform(MockMvcRequestBuilders.get("/api/v1/auth/oauth/start/" + provider)
                            .param("challenge", "x".repeat(43)))
                    .andExpect(status().isFound()).andExpect(redirectedUrl("/oauth2/authorization/" + provider));
        }
        mvc.perform(MockMvcRequestBuilders.get("/api/v1/auth/oauth/start/other"))
                .andExpect(status().isNotFound());
    }

    @Test
    void adminCanPublishAndPublicResponsesExcludeStorageKey() throws Exception {
        mvc.perform(post(ADMIN_PRODUCTS).header(HttpHeaders.AUTHORIZATION, bearerToken("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value(201))
                .andExpect(jsonPath("$.data.id").isNotEmpty())
                .andExpect(content().string(not(containsString("private/original.pdf"))));

        mvc.perform(get(PRODUCTS).param("limit", "1").param("offset", "0"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].slug").value("sql-guide"))
                .andExpect(jsonPath("$.data[0].storageKey").doesNotHaveJsonPath())
                .andExpect(content().string(not(containsString("private/original.pdf"))));

        mvc.perform(get(PRODUCTS + "/sql-guide"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.price").value(59000))
                .andExpect(jsonPath("$.data.storageKey").doesNotHaveJsonPath())
                .andExpect(content().string(not(containsString("private/original.pdf"))));
    }

    @Test
    void filtersBeforePaginationAndOnlyReturnsPublishedDocuments() throws Exception {
        jdbc.update("""
                INSERT INTO products (title, slug, description, category, price, storage_key, status)
                VALUES ('SQL Intro', 'intro', 'Databases', 'TECH', 0, 'intro', 'PUBLISHED'),
                       ('Indexes', 'indexes', 'SQL patterns', 'TECH', 100, 'indexes', 'PUBLISHED'),
                       ('SQL Draft', 'draft', 'Databases', 'TECH', 200, 'draft', 'DRAFT'),
                       ('SQL CV', 'cv', 'Databases', 'CAREER', 300, 'cv', 'PUBLISHED')
                """);
        mvc.perform(get(PRODUCTS).param("q", "sql").param("category", "TECH").param("sort", "high")
                        .param("limit", "1").param("offset", "1"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data[0].slug").value("intro"));
        mvc.perform(get(PRODUCTS).param("price", "paid").param("category", "TECH"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].slug").value("indexes"));
        String ids = jdbc.queryForObject("SELECT string_agg(id::text, ',') FROM products WHERE slug IN ('cv','draft')", String.class);
        mvc.perform(get(PRODUCTS).param("ids", ids))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].slug").value("cv"));
    }

    @Test
    void draftsStayPrivate() throws Exception {
        mvc.perform(post(ADMIN_PRODUCTS).header(HttpHeaders.AUTHORIZATION, bearerToken("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON).content(BODY.replace("PUBLISHED", "DRAFT")))
                .andExpect(status().isCreated());
        mvc.perform(get(PRODUCTS)).andExpect(status().isOk()).andExpect(jsonPath("$.data").isEmpty());
        mvc.perform(get(PRODUCTS + "/sql-guide")).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    void anonymousCannotCreateProducts() throws Exception {
        mvc.perform(post(ADMIN_PRODUCTS).contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void customerCannotCreateProducts() throws Exception {
        mvc.perform(post(ADMIN_PRODUCTS).header(HttpHeaders.AUTHORIZATION, bearerToken("CUSTOMER"))
                        .contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isForbidden());
    }

    @Test
    void missingPriceDoesNotCreateFreeProduct() throws Exception {
        mvc.perform(post(ADMIN_PRODUCTS).header(HttpHeaders.AUTHORIZATION, bearerToken("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON).content(BODY.replace("\"price\":59000,", "")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("price: Price is required."));
    }
}
