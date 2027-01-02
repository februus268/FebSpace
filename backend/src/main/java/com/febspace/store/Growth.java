package com.febspace.store;

import com.febspace.common.operations.RequestLimits;
import com.febspace.common.response.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1")
public class Growth {
    private final JdbcTemplate db;
    private final RequestLimits limits;

    private UUID buyer(Jwt jwt) {
        UUID id=UUID.fromString(jwt.getSubject());
        if (db.queryForList("SELECT id FROM users WHERE id=? AND status='ACTIVE' AND role='CUSTOMER'",id).isEmpty())
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        return id;
    }

    @PostMapping("/me/checkout/{id}")
    public ApiResponse<Void> checkout(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id) {
        UUID user=buyer(jwt);
        limits.check("checkout-step",jwt.getSubject(),60,60);
        Discovery.requirePublished(db,id);
        db.update("INSERT INTO shopping_steps(buyer,product,stage) VALUES(?,?,'checkout')",user,id);
        return ApiResponse.ok("Recorded",null);
    }

    @GetMapping("/me/growth")
    public ApiResponse<Map<String,Object>> settings(@AuthenticationPrincipal Jwt jwt) {
        UUID user=buyer(jwt);
        return ApiResponse.ok("Preferences",db.queryForMap("""
                SELECT g.code,coalesce(g.marketing,false) marketing,coalesce(g.reminders,false) reminders,
                    coalesce(g.clicks,0) clicks,
                    (SELECT count(DISTINCT user_id) FROM partner_conversions WHERE partner=u.id) buyers
                FROM users u LEFT JOIN growth_accounts g ON g.user_id=u.id WHERE u.id=?
                """,user));
    }

    public record Preferences(boolean marketing, boolean reminders) {}

    @PutMapping("/me/growth")
    public ApiResponse<Void> update(@AuthenticationPrincipal Jwt jwt,@RequestBody Preferences input) {
        db.update("""
                INSERT INTO growth_accounts(user_id,marketing,reminders) VALUES(?,?,?)
                ON CONFLICT(user_id) DO UPDATE SET marketing=excluded.marketing,reminders=excluded.reminders,
                consent_updated=now()
                """,buyer(jwt),input.marketing(),input.reminders());
        return ApiResponse.ok("Updated",null);
    }

    @PostMapping("/me/growth/share")
    public ApiResponse<Void> enroll(@AuthenticationPrincipal Jwt jwt) {
        db.update("INSERT INTO growth_accounts(user_id) VALUES(?) ON CONFLICT DO NOTHING",buyer(jwt));
        return ApiResponse.ok("Link ready",null);
    }

    @PostMapping("/growth/unsubscribe/{key}")
    public ApiResponse<Void> unsubscribe(@PathVariable UUID key) {
        db.update("""
                UPDATE growth_accounts SET marketing=false,reminders=false,consent_updated=now()
                WHERE unsubscribe_key=?
                """,key);
        return ApiResponse.ok("Unsubscribed",null);
    }

    @PostMapping("/growth/visit/{code}")
    public ApiResponse<Boolean> visit(@PathVariable UUID code,
            @RequestHeader(value="X-FebSpace-Client",defaultValue="unknown") String client) {
        limits.check("share-click",client,60,60);
        return ApiResponse.ok("Visit",db.update("""
                UPDATE growth_accounts g SET clicks=clicks+1 FROM users u
                WHERE g.code=? AND g.user_id=u.id AND u.status='ACTIVE' AND u.role='CUSTOMER'
                """,code)>0);
    }

    @GetMapping("/admin/growth")
    public ApiResponse<Map<String,Object>> report(@RequestParam(defaultValue="0") int offset) {
        if(offset<0) throw new IllegalArgumentException("Invalid page");
        return ApiResponse.ok("Growth",Map.of(
            "audience",db.queryForObject("""
                SELECT count(*) FROM growth_accounts g JOIN users u ON u.id=g.user_id
                WHERE marketing AND u.status='ACTIVE' AND u.role='CUSTOMER'
                """,Long.class),
            "campaigns",db.queryForList("""
                SELECT c.subject,c.created_at AS stamp,count(o.id) AS audience,
                    count(*) FILTER(WHERE state='SENT') sent,count(*) FILTER(WHERE state='FAILED') failed,
                    count(*) FILTER(WHERE state='SKIPPED') skipped
                FROM campaigns c LEFT JOIN outreach o ON o.campaign=c.id
                GROUP BY c.id ORDER BY stamp DESC LIMIT 20
                """),
            "partners",db.queryForList("""
                SELECT g.user_id AS id,u.full_name AS name,g.code,g.clicks,
                    count(c.order_id) AS sales,coalesce(sum(c.amount),0) AS revenue
                FROM growth_accounts g JOIN users u ON u.id=g.user_id
                LEFT JOIN partner_conversions c ON c.partner=g.user_id
                GROUP BY g.user_id,u.full_name ORDER BY sales DESC,g.clicks DESC,g.user_id LIMIT 21 OFFSET ?
                """,offset),
            "reminders",db.queryForList("SELECT state,count(*) AS total FROM outreach WHERE reminder IS NOT NULL GROUP BY state")));
    }

    public record Campaign(@NotBlank @Size(max=120) @Pattern(regexp="[^\\p{Cntrl}]+") String subject,
            @NotBlank @Size(max=3000) String body,@NotNull UUID id) {}

    @PostMapping("/admin/growth/campaigns")
    @Transactional
    public ApiResponse<Void> campaign(@AuthenticationPrincipal Jwt jwt,@RequestBody @Valid Campaign input) {
        limits.check("campaign",jwt.getSubject(),5,3600);
        if(db.update("INSERT INTO campaigns(id,subject,body) VALUES(?,?,?) ON CONFLICT DO NOTHING",
                input.id(),input.subject(),input.body())==1)
            db.update("""
                    INSERT INTO outreach(recipient,campaign)
                    SELECT g.user_id,? FROM growth_accounts g JOIN users u ON u.id=g.user_id
                    WHERE g.marketing AND u.status='ACTIVE' AND u.role='CUSTOMER'
                    """,input.id());
        return ApiResponse.ok("Queued",null);
    }
}
