package com.febspace.store;

import com.febspace.common.response.ApiResponse;
import com.febspace.product.internal.ProductService;
import com.febspace.product.internal.PrivateFileStorage;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.io.IOException;
import java.sql.SQLException;
import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequiredArgsConstructor
public class Editions {
    private final JdbcTemplate db;
    private final ProductService products;
    private final PrivateFileStorage storage;

    public record Bundle(@NotBlank @Size(max=255) String title, @NotBlank @Size(max=255) @Pattern(regexp="[a-z0-9]+(-[a-z0-9]+)*") String slug,
            @NotBlank String description, @Min(0) long price, @NotNull @Size(min=2,max=10) Set<@NotNull UUID> items) {}

    @GetMapping("/api/v1/admin/bundles/options")
    public ApiResponse<List<Map<String,Object>>> options() {
        return ApiResponse.ok("Available documents",db.queryForList("""
                SELECT id,title FROM products WHERE status='PUBLISHED'
                AND NOT EXISTS(SELECT 1 FROM bundle_items WHERE bundle_id=products.id)
                ORDER BY title,id
                """));
    }

    @PostMapping("/api/v1/admin/bundles")
    @Transactional(rollbackFor=Exception.class)
    public ApiResponse<UUID> create(@Valid @RequestBody Bundle input) throws SQLException {
        for (UUID member : input.items()) {
            if (db.queryForList("""
                    SELECT id FROM products WHERE id=? AND status='PUBLISHED'
                    AND NOT EXISTS(SELECT 1 FROM bundle_items WHERE bundle_id=products.id) FOR SHARE
                    """,member).isEmpty()) throw new IllegalArgumentException("Choose published individual documents.");
        }
        UUID id = products.createProduct(new ProductService.ProductInput(input.title(), input.slug(), input.description(),
                "ACADEMIC", input.price(), null, null, "bundles/"+UUID.randomUUID()+".zip","DRAFT"));
        for (UUID member : input.items())
            db.update("INSERT INTO bundle_items VALUES(?,?)",id,member);
        return ApiResponse.ok("Bundle draft created",id);
    }

    @GetMapping("/api/v1/products/{id}/editions")
    public ApiResponse<Map<String,Object>> editions(@PathVariable UUID id) {
        Discovery.requirePublished(db,id);
        return describe(id);
    }

    @GetMapping("/api/v1/admin/products/{id}/editions")
    public ApiResponse<Map<String,Object>> describe(@PathVariable UUID id) {
        return ApiResponse.ok("Editions",Map.of("versions",db.queryForList("""
                SELECT version, published_at AS "publishedAt" FROM product_versions
                WHERE product_id=? ORDER BY version DESC
                """,id),"items",db.queryForList("""
                SELECT p.title,CASE WHEN p.status='PUBLISHED' THEN p.slug END AS slug
                FROM bundle_items b JOIN products p ON p.id=b.product_id
                WHERE b.bundle_id=? ORDER BY p.title,p.id
                """,id)));
    }

    public record Asset(UUID id, String title, String key) {}

    public List<Asset> assets(UUID product, Integer version) {
        var items = db.query("""
                SELECT p.id,p.title,v.storage_key FROM bundle_items b JOIN products p ON p.id=b.product_id
                JOIN LATERAL (SELECT storage_key FROM product_versions WHERE product_id=p.id
                    ORDER BY version DESC LIMIT 1) v ON true
                WHERE b.bundle_id=? ORDER BY p.title,p.id
                """,(rs,n)->new Asset(rs.getObject(1,UUID.class),rs.getString(2),rs.getString(3)),product);
        if (!items.isEmpty() && version==null) return items;
        var keys=db.queryForList("""
                SELECT storage_key FROM product_versions WHERE product_id=? AND (?::integer IS NULL OR version=?)
                ORDER BY version DESC LIMIT 1
                """,String.class,product,version,version);
        if (keys.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Edition unavailable");
        return List.of(new Asset(product,"",keys.getFirst()));
    }

    public void zip(List<Asset> items,HttpServletResponse response) throws IOException {
        response.setContentType("application/zip");
        response.setHeader("Content-Disposition","attachment; filename=bundle.zip");
        try(var zip=new ZipOutputStream(response.getOutputStream())) {
            zip.setLevel(0);
            int index=0;
            for (Asset item : items) {
                try(var file=storage.open(item.key())) {
                    String name=item.title().replaceAll("[^\\p{L}\\p{N} _-]","_");
                    String ext=file.name().replaceAll("^.*\\.","").replaceAll("[^A-Za-z0-9]","");
                    zip.putNextEntry(new ZipEntry(++index+"-"+name+"."+ext));
                    file.stream().transferTo(zip);
                    zip.closeEntry();
                }
            }
        }
    }
}
