package com.febspace.product.internal;

import com.febspace.db.ProductsQueries;
import java.sql.SQLException;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;

import org.springframework.cache.annotation.CacheEvict;
import org.springframework.transaction.event.TransactionalEventListener;
import com.febspace.order.OrderCompletedEvent;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ProductService {

    private static final Set<String> CATEGORIES = Set.of("TECH", "ACADEMIC", "TEMPLATE", "CAREER");
    private static final Set<String> STATUSES = Set.of("DRAFT", "PUBLISHED", "ARCHIVED");

    private final ProductsQueries productsQueries;

    public record ProductInput(String title, String slug, String description, String category, long price,
            String coverImageUrl, String previewUrl, String storageKey, String status) {

        public ProductInput {
            if (title == null || title.isBlank() || title.length() > 255) {
                throw new IllegalArgumentException("Title is required and must not exceed 255 characters.");
            }
            if (slug == null || slug.isBlank() || slug.length() > 255) {
                throw new IllegalArgumentException("Slug is required and must not exceed 255 characters.");
            }
            if (description == null || description.isBlank()) {
                throw new IllegalArgumentException("Description is required.");
            }
            if (category == null || !CATEGORIES.contains(category)) {
                throw new IllegalArgumentException("Invalid product category.");
            }
            if (price < 0) {
                throw new IllegalArgumentException("Price cannot be negative.");
            }
            if (storageKey == null || storageKey.isBlank()) {
                throw new IllegalArgumentException("Storage key is required.");
            }
            PreviewImages.parse(previewUrl);
            if (status == null || !STATUSES.contains(status)) {
                throw new IllegalArgumentException("Invalid product status.");
            }
        }
    }

    @Cacheable(value = "published_products", key = "(#limit ?: 20) + '_' + (#offset ?: 0)")
    public List<ProductsQueries.ListPublishedProductsRow> listPublishedProducts(Integer limit, Integer offset)
            throws SQLException {
        return searchProducts(limit, offset, "", "", "", "newest", List.of());
    }

    @Cacheable(value = "published_products", key = "'popular_' + #limit + '_' + #offset",
            condition = "#sort == 'popular' && #category.isEmpty() && #query.isEmpty() && #price.isEmpty() && #ids.isEmpty()")
    public List<ProductsQueries.ListPublishedProductsRow> searchProducts(Integer limit, Integer offset,
            String category, String query, String price, String sort, List<UUID> ids) throws SQLException {
        if ((!category.isEmpty() && !CATEGORIES.contains(category)) || query.length() > 255
                || !Set.of("", "free", "paid").contains(price)
                || !Set.of("newest", "popular", "low", "high").contains(sort) || ids.size() > 100) {
            throw new IllegalArgumentException("Invalid catalog filters.");
        }
        int size = limit == null ? 20 : limit;
        int start = offset == null ? 0 : offset;
        if (size < 1 || size > 100 || start < 0) {
            throw new IllegalArgumentException("Limit must be between 1 and 100 and offset must be non-negative.");
        }
        String productIds = String.join(",", ids.stream().map(id -> id.toString()).toList());
        return productsQueries.listPublishedProducts(productIds, sort, category, query.trim(), price, size, start);
    }

    @Cacheable(value = "product_detail", key = "#slug")
    public ProductsQueries.GetProductBySlugRow getProductBySlug(String slug) throws SQLException {
        return productsQueries.getProductBySlug(slug).orElseThrow(ProductService::notFound);
    }

    @PreAuthorize("hasRole('ADMIN')")
    public ProductsQueries.GetProductByIdRow getProductById(UUID id) throws SQLException {
        return productsQueries.getProductById(id).orElseThrow(ProductService::notFound);
    }

    @CacheEvict(cacheNames = {"published_products", "product_detail"}, allEntries = true)
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(rollbackFor = Exception.class)
    public UUID createProduct(ProductInput input) throws SQLException {
        try {
            return productsQueries.createProduct(input.title(), input.slug(), input.description(), input.category(),
                    input.price(), input.coverImageUrl(), input.previewUrl(), input.storageKey(), input.status())
                    .orElseThrow(() -> new IllegalStateException("Unable to create the product."))
                    .id();
        } catch (SQLException ex) {
            throw translateConflict(ex);
        }
    }

    @CacheEvict(cacheNames = {"published_products", "product_detail"}, allEntries = true)
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(rollbackFor = Exception.class)
    public void updateProduct(UUID id, ProductInput input) throws SQLException {
        try {
            productsQueries.updateProduct(input.title(), input.slug(), input.description(), input.category(),
                    input.price(), input.coverImageUrl(), input.previewUrl(), input.storageKey(), input.status(), id)
                    .orElseThrow(ProductService::notFound);
        } catch (SQLException ex) {
            throw translateConflict(ex);
        }
    }

    @TransactionalEventListener
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.NOT_SUPPORTED)
    @CacheEvict(cacheNames = {"published_products", "product_detail"}, allEntries = true)
    public void refreshDownloads(OrderCompletedEvent event) {
        // A completed order increments the product counter in the same transaction.
    }

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found.");
    }

    private static ResponseStatusException translateConflict(SQLException ex) throws SQLException {
        if ("23505".equals(ex.getSQLState())) {
            return new ResponseStatusException(HttpStatus.CONFLICT, "This product slug is already in use.", ex);
        }
        throw ex;
    }
}
