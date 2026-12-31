package com.febspace.product.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.febspace.product.internal.ProductService.ProductInput;
import java.sql.SQLException;
import java.util.UUID;
import net.datafaker.Faker;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.springframework.cache.CacheManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest(properties = "febspace.order.cleanup.enabled=false")
@Transactional
class ProductServiceTest {

    private static final String SCHEMA = "product_test_" + UUID.randomUUID().toString().replace("-", "");
    private final Faker faker = new Faker();

    @Autowired
    private ProductService products;

    @DynamicPropertySource
    static void isolateDatabase(DynamicPropertyRegistry properties) {
        properties.add("spring.flyway.schemas", () -> SCHEMA);
        properties.add("spring.flyway.default-schema", () -> SCHEMA);
        properties.add("spring.datasource.hikari.schema", () -> SCHEMA);
    }

    // Transaction rollback does not roll back entries written to Redis.
    @AfterEach
    void clearProductCaches(@Autowired CacheManager caches) {
        caches.getCache("published_products").clear();
        caches.getCache("product_detail").clear();
    }

    @AfterAll
    static void removeTestSchema(@Autowired JdbcTemplate jdbc) {
        jdbc.execute("DROP SCHEMA " + SCHEMA + " CASCADE");
    }

    private ProductInput product(String slug, String status, long price) {
        return new ProductInput(faker.book().title(), slug, faker.lorem().sentence(), "TECH", price,
                null, null, "private/" + slug + ".pdf", status);
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void onlyPublishedProductsAreVisible() throws SQLException {
        UUID id = products.createProduct(product("guide", "DRAFT", 0));
        assertThat(products.getProductById(id).storageKey()).isEqualTo("private/guide.pdf");
        assertNotVisible("guide");

        products.updateProduct(id, product("guide", "PUBLISHED", 59000));
        assertThat(products.getProductBySlug("guide").price()).isEqualTo(59000);
        assertThat(products.listPublishedProducts(null, null)).singleElement()
                .satisfies(row -> assertThat(row.id()).isEqualTo(id));

        products.updateProduct(id, product("guide", "ARCHIVED", 59000));
        assertNotVisible("guide");
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void popularCacheIsSeparateAndInvalidatedOnRepricing(@Autowired CacheManager caches) throws SQLException {
        UUID id = products.createProduct(product("book", "PUBLISHED", 59000));
        var cache = caches.getCache("published_products");
        products.searchProducts(4, 0, "", "", "", "popular", java.util.List.of());
        assertThat(cache.get("popular_4_0")).isNotNull();
        assertThat(products.searchProducts(4, 0, "", "", "", "popular", java.util.List.of()))
                .singleElement().satisfies(row -> assertThat(row.price()).isEqualTo(59000));
        products.updateProduct(id, product("book", "PUBLISHED", 79000));
        assertThat(cache.get("popular_4_0")).isNull();
        assertThat(products.searchProducts(4, 0, "", "", "", "popular", java.util.List.of()))
                .singleElement().satisfies(row -> assertThat(row.price()).isEqualTo(79000));
    }

    private void assertNotVisible(String slug) throws SQLException {
        assertThat(products.listPublishedProducts(null, null)).isEmpty();
        var error = assertThrows(ResponseStatusException.class, () -> products.getProductBySlug(slug));
        assertThat(error.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void anonymousUserCanReadCatalog(@Autowired JdbcTemplate jdbc) throws SQLException {
        jdbc.update("""
                INSERT INTO products (title, slug, description, category, price, storage_key, status)
                SELECT 'Sample', 'sample-' || i, 'Preview', 'TECH', 0, 'private/' || i, 'PUBLISHED'
                FROM generate_series(1, 21) AS i
                """);
        assertThat(products.listPublishedProducts(null, null)).hasSize(20);
        assertThat(products.listPublishedProducts(null, null).getFirst().category()).isEqualTo("TECH");
        assertThat(products.listPublishedProducts(10, 20)).hasSize(1);
        assertThat(products.getProductBySlug("sample-1").price()).isZero();
        assertThat(products.getProductBySlug("sample-1").slug()).isEqualTo("sample-1");
    }

    @Test
    @WithMockUser(roles = "CUSTOMER")
    void customerCannotAccessAdminOperations() {
        UUID id = UUID.randomUUID();
        var input = product("guide", "DRAFT", 0);
        assertThrows(AccessDeniedException.class, () -> products.getProductById(id));
        assertThrows(AccessDeniedException.class, () -> products.createProduct(input));
        assertThrows(AccessDeniedException.class, () -> products.updateProduct(id, input));
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void duplicateSlugReturnsConflict() throws SQLException {
        products.createProduct(product("guide", "PUBLISHED", 0));
        var error = assertThrows(ResponseStatusException.class,
                () -> products.createProduct(product("guide", "DRAFT", 0)));
        assertThat(error.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void missingProductCannotBeUpdated() {
        var error = assertThrows(ResponseStatusException.class,
                () -> products.updateProduct(UUID.randomUUID(), product("guide", "DRAFT", 0)));
        assertThat(error.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void invalidInputsAreRejected() {
        assertThrows(IllegalArgumentException.class, () -> products.listPublishedProducts(0, 0));
        assertThrows(IllegalArgumentException.class, () -> products.listPublishedProducts(101, 0));
        assertThrows(IllegalArgumentException.class, () -> products.listPublishedProducts(20, -1));
        assertThrows(IllegalArgumentException.class, () -> product("guide", "DRAFT", -1));
        assertThrows(IllegalArgumentException.class, () -> product("guide", "UNKNOWN", 0));
    }
}
