package com.febspace.product.api;

import com.febspace.common.response.ApiResponse;
import com.febspace.db.ProductsQueries;
import com.febspace.product.internal.PrivateFileStorage;
import com.febspace.product.internal.ProductService;
import com.febspace.product.internal.PreviewImages;
import com.febspace.product.internal.R2PublicStorage;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.io.IOException;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class ProductController {

    private final ProductService productService;
    private final R2PublicStorage r2PublicStorage;
    private final PrivateFileStorage privateFileStorage;

    public record ProductResponse(UUID id, String title, String slug, String description, String category,
            long price, String coverImageUrl, String previewUrl, List<String> previewUrls, int downloadCount,
            OffsetDateTime createdAt, OffsetDateTime updatedAt) {

        static ProductResponse from(ProductsQueries.ListPublishedProductsRow row) {
            var previews = PreviewImages.parse(row.previewUrl());
            return new ProductResponse(row.id(), row.title(), row.slug(), row.description(), row.category(),
                    row.price(), row.coverImageUrl(), previews.stream().findFirst().orElse(null), previews,
                    row.downloadCount(),
                    row.createdAt(), row.updatedAt());
        }

        static ProductResponse from(ProductsQueries.GetProductBySlugRow row) {
            var previews = PreviewImages.parse(row.previewUrl());
            return new ProductResponse(row.id(), row.title(), row.slug(), row.description(), row.category(),
                    row.price(), row.coverImageUrl(), previews.stream().findFirst().orElse(null), previews,
                    row.downloadCount(),
                    row.createdAt(), row.updatedAt());
        }
    }

    public record CreateProductRequest(String title, String slug, String description, String category,
            @NotNull(message = "Price is required.") Long price, String coverImageUrl, String previewUrl,
            String storageKey, String status) {

        ProductService.ProductInput toInput() {
            return new ProductService.ProductInput(title, slug, description, category, price,
                    coverImageUrl, previewUrl, storageKey, status);
        }
    }

    public record ProductCreated(UUID id) {
    }

    @GetMapping("/products")
    public ApiResponse<List<ProductResponse>> listProducts(
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Integer offset,
            @RequestParam(defaultValue = "") String category,
            @RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "") String price,
            @RequestParam(defaultValue = "newest") String sort,
            @RequestParam(defaultValue = "") List<UUID> ids) throws SQLException {
        var rows = category.isEmpty() && q.isEmpty() && price.isEmpty() && sort.equals("newest") && ids.isEmpty()
                ? productService.listPublishedProducts(limit, offset)
                : productService.searchProducts(limit, offset, category, q, price, sort, ids);
        var products = rows.stream()
                .map(ProductResponse::from)
                .toList();
        return ApiResponse.ok("Products retrieved successfully.", products);
    }

    @GetMapping("/products/{slug}")
    public ApiResponse<ProductResponse> getProduct(@PathVariable String slug) throws SQLException {
        var product = productService.getProductBySlug(slug);
        return ApiResponse.ok("Product retrieved successfully.", ProductResponse.from(product));
    }

    @GetMapping("/admin/products/{id}")
    public ApiResponse<ProductsQueries.GetProductByIdRow> getAdminProduct(@PathVariable UUID id) throws SQLException {
        return ApiResponse.ok("Document.", productService.getProductById(id));
    }

    @PutMapping("/admin/products/{id}")
    public ApiResponse<ProductCreated> update(@PathVariable UUID id, @Valid @RequestBody CreateProductRequest request)
            throws SQLException {
        productService.updateProduct(id, request.toInput());
        return ApiResponse.ok("Document updated.", new ProductCreated(id));
    }

    @PostMapping(value = "/admin/documents", consumes = "multipart/form-data")
    public ApiResponse<ProductCreated> save(@RequestParam(required = false) UUID id,
            @RequestParam String title, @RequestParam String slug, @RequestParam String description,
            @RequestParam String category, @RequestParam long price, @RequestParam String status,
            @RequestParam(required = false) String coverImageUrl, @RequestParam(required = false) String previewUrl,
            @RequestParam(required = false) MultipartFile file) throws IOException, SQLException {
        String key = id == null ? null : productService.getProductById(id).storageKey();
        boolean uploading = file != null && !file.isEmpty();
        if (uploading) key = privateFileStorage.store(file);
        try {
            var input = new ProductService.ProductInput(title, slug, description, category, price,
                    coverImageUrl, previewUrl, key, status);
            if (id == null)
                id = productService.createProduct(input);
            else
                productService.updateProduct(id, input);
            return ApiResponse.ok("Document saved.", new ProductCreated(id));
        } catch (SQLException | RuntimeException ex) {
            if (uploading) {
                try {
                    privateFileStorage.deleteUpload(key);
                } catch (RuntimeException cleanup) {
                    ex.addSuppressed(cleanup);
                }
            }
            throw ex;
        }
    }

    @PostMapping(value = "/admin/media/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Map<String, String>> uploadPublicMedia(
            @RequestParam("file") MultipartFile file,
            @RequestParam(required = false) MultipartFile thumbnail,
            @RequestParam(required = false) MultipartFile medium,
            @RequestParam(required = false) MultipartFile large,
            @RequestParam(defaultValue = "covers") String folder) throws IOException {
        String safeFolder = "previews".equals(folder) ? "previews" : "covers";
        String publicUrl = r2PublicStorage.uploadPublicAsset(file, safeFolder, thumbnail, medium, large);
        return ApiResponse.ok("File uploaded to CDN.", Map.of("url", publicUrl));
    }

    @PostMapping("/admin/products")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ProductCreated> createProduct(@Valid @RequestBody CreateProductRequest request)
            throws SQLException {
        UUID id = productService.createProduct(request.toInput());
        return new ApiResponse<>(201, "Product created successfully.", new ProductCreated(id), Instant.now());
    }
}
