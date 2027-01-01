package com.febspace.product.api;

import com.febspace.product.internal.ProductService;
import com.febspace.product.internal.PreviewImages;
import com.febspace.product.internal.R2PublicStorage;
import java.sql.SQLException;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class ProductMediaController {
    private final ProductService products;
    private final R2PublicStorage storage;

    @GetMapping("/products/{id}/media/{variant}")
    public ResponseEntity<InputStreamResource> published(@PathVariable UUID id, @PathVariable String variant,
            @RequestParam(defaultValue = "0") int index)
            throws SQLException {
        // Recheck publication even when the storefront still has a cached product.
        var product = products.searchProducts(1, 0, "", "", "", "newest", List.of(id)).stream()
                .filter(row -> id.equals(row.id())).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        String reference;
        if (variant.equals("preview")) {
            var previews = PreviewImages.parse(product.previewUrl());
            if (index < 0 || index >= previews.size()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
            reference = previews.get(index);
        } else {
            reference = product.coverImageUrl();
        }
        return inline(storage.open(reference, variant));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/admin/media/cover")
    public ResponseEntity<InputStreamResource> draftCover(@RequestParam String path,
            @RequestParam(defaultValue = "medium") String variant) {
        return inline(storage.open(path, variant));
    }

    private static ResponseEntity<InputStreamResource> inline(R2PublicStorage.Asset asset) {
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(asset.contentType()))
                .body(new InputStreamResource(asset.stream()));
    }
}
