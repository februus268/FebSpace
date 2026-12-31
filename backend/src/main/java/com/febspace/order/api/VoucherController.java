package com.febspace.order.api;

import com.febspace.common.operations.RequestLimits;
import com.febspace.common.response.ApiResponse;
import com.febspace.order.internal.Vouchers;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class VoucherController {
    private final Vouchers vouchers;
    private final JdbcTemplate db;
    private final RequestLimits limits;

    public record NewVoucher(@NotBlank @Size(max=32) String code, @Min(1) @Max(99) int percentOff,
            @Min(1) int maxUses, @NotNull @Future OffsetDateTime expiresAt) {}
    public record Preview(@NotNull UUID productId, @NotBlank @Size(max=32) String code) {}

    @PostMapping("/admin/vouchers")
    public ApiResponse<String> create(@Valid @RequestBody NewVoucher input) {
        String code = Vouchers.normalize(input.code());
        if (db.update("""
                INSERT INTO vouchers(code,percent_off,max_uses,expires_at) VALUES(?,?,?,?)
                ON CONFLICT DO NOTHING
                """,code,input.percentOff(),input.maxUses(),input.expiresAt()) == 0)
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Voucher already exists.");
        return ApiResponse.ok("Voucher created.",code);
    }

    @GetMapping("/admin/vouchers")
    public ApiResponse<List<Map<String,Object>>> list(@RequestParam(defaultValue="20") int limit,
            @RequestParam(defaultValue="0") int offset) {
        if (limit<1 || limit>100 || offset<0) throw new IllegalArgumentException("Invalid pagination.");
        return ApiResponse.ok("Vouchers",db.queryForList("""
                SELECT v.code,v.enabled,v.percent_off AS "percentOff",v.expires_at AS "expiresAt",
                       v.max_uses AS "maxUses", count(*) FILTER(WHERE o.status='PENDING') AS reserved,
                       count(*) FILTER(WHERE o.status='COMPLETED') AS redeemed
                FROM vouchers v LEFT JOIN order_vouchers ov ON ov.code=v.code LEFT JOIN orders o ON o.id=ov.order_id
                GROUP BY v.code ORDER BY v.created_at DESC,v.code LIMIT ? OFFSET ?
                """,limit,offset));
    }

    @DeleteMapping("/admin/vouchers/{code}")
    public ApiResponse<Void> disable(@PathVariable String code) {
        if (db.update("UPDATE vouchers SET enabled=false WHERE code=?",Vouchers.normalize(code))==0)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Voucher not found.");
        return ApiResponse.ok("Voucher disabled.",null);
    }

    @PreAuthorize("hasRole('CUSTOMER')")
    @PostMapping("/me/vouchers/preview")
    public ApiResponse<Vouchers.Discount> preview(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody Preview body) {
        limits.check("voucher",jwt.getSubject(),10,60);
        return ApiResponse.ok("Voucher preview.",vouchers.preview(UUID.fromString(jwt.getSubject()),body.productId(),body.code()));
    }
}
