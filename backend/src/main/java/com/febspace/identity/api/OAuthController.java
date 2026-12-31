package com.febspace.identity.api;

import com.febspace.common.response.ApiResponse;
import com.febspace.identity.internal.OAuthExchange;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.net.URI;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth/oauth")
@RequiredArgsConstructor
public class OAuthController {
    private final OAuthExchange exchange;

    @GetMapping("/start/{provider:google|github}")
    public ResponseEntity<Void> start(@PathVariable String provider, @RequestParam String challenge,
            HttpSession session) {
        if (!challenge.matches("[A-Za-z0-9_-]{43}")) return ResponseEntity.badRequest().build();
        session.setAttribute(OAuthExchange.CHALLENGE, challenge);
        return ResponseEntity.status(302).location(URI.create("/oauth2/authorization/" + provider)).build();
    }

    public record ExchangeRequest(@NotNull UUID code, @NotNull @Pattern(regexp = "[A-Za-z0-9_-]{43}") String verifier) {}

    @PostMapping("/exchange")
    public ApiResponse<Map<String, String>> exchange(@Valid @RequestBody ExchangeRequest request) {
        String token = exchange.redeem(request.code(), request.verifier());
        return ApiResponse.ok("Login successful.", Map.of("accessToken", token));
    }
}
