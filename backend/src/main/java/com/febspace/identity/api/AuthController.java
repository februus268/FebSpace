package com.febspace.identity.api;

import com.febspace.common.operations.RequestLimits;
import com.febspace.common.response.ApiResponse;
import com.febspace.identity.internal.AccountLinks;
import com.febspace.identity.internal.AuthService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.sql.SQLException;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {
    private final AuthService authService;
    private final AccountLinks links;
    private final RequestLimits limits;

    private final com.febspace.common.operations.MailDelivery mail;

    @GetMapping("/mail-status")
    public ApiResponse<Map<String,Boolean>> mailStatus() {
        return ApiResponse.ok("Mail configuration", Map.of("configured", mail.configured()));
    }

    @ModelAttribute
    public void throttle(jakarta.servlet.http.HttpServletRequest request) {
        String client = request.getHeader("X-FebSpace-Client");
        if ("POST".equals(request.getMethod()) && client != null && !client.isBlank()) {
            limits.check("auth-ip", client, 60, 60);
        }
    }

    public record RegisterRequest(@NotBlank @Email @Size(max=320) String email,
            @NotBlank @Size(min=12,max=72) String password, @NotBlank @Size(max=100) String fullName) {}
    public record LoginRequest(@NotBlank @Email @Size(max=320) String email, @NotBlank @Size(max=100) String password) {}
    public record EmailRequest(@NotBlank @Email @Size(max=320) String email) {}
    public record RedeemRequest(@NotBlank @Pattern(regexp="[A-Za-z0-9_-]{43}") String token,
            @NotBlank @Size(max=72) String password) {}

    @PostMapping("/register")
    public ApiResponse<Map<String, UUID>> register(@Valid @RequestBody RegisterRequest req) throws SQLException {
        limits.check("register", req.email(), 4, 900);
        UUID id = authService.signup(req.email(), req.password(), req.fullName());
        return ApiResponse.ok("Check your email to verify your account.", Map.of("userId", id));
    }

    @PostMapping("/login")
    public ApiResponse<Map<String, String>> login(@Valid @RequestBody LoginRequest req) throws SQLException {
        limits.check("login", req.email(), 12, 600);
        return ApiResponse.ok("Login successful.", Map.of("accessToken", authService.login(req.email(), req.password())));
    }

    @PostMapping({"/forgot-password", "/resend-verification"})
    public ApiResponse<Void> request(@Valid @RequestBody EmailRequest req, jakarta.servlet.http.HttpServletRequest http) {
        limits.check("links", req.email(), 3, 900);
        links.request(req.email(), http.getRequestURI().endsWith("/forgot-password") ? "reset" : "verify");
        return ApiResponse.ok("If the account is eligible, check your inbox.", null);
    }

    @PostMapping({"/reset-password", "/verify-email"})
    public ApiResponse<Void> redeem(@Valid @RequestBody RedeemRequest req, jakarta.servlet.http.HttpServletRequest http) {
        limits.check("redeem", req.token(), 6, 900);
        links.redeem(req.token(), req.password(), http.getRequestURI().endsWith("/reset-password") ? "reset" : "verify");
        return ApiResponse.ok("Account updated.", null);
    }
}
