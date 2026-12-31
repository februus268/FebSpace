package com.febspace.identity.api;

import com.febspace.common.response.ApiResponse;
import com.febspace.identity.internal.AuthService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.sql.SQLException;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    public record RegisterRequest(
            @NotBlank(message = "Email is required.") @Email(message = "Enter a valid email address.") String email,
            @NotBlank(message = "Password is required.")
            @Size(min = 6, max = 100, message = "Password must contain 6 to 100 characters.") String password,
            @NotBlank(message = "Full name is required.")
            @Size(max = 100, message = "Full name must not exceed 100 characters.") String fullName) {
    }

    public record LoginRequest(
            @NotBlank(message = "Email is required.") @Email(message = "Enter a valid email address.") String email,
            @NotBlank(message = "Password is required.") String password) {
    }

    @PostMapping("/register")
    public ApiResponse<Map<String, UUID>> register(@Valid @RequestBody RegisterRequest req) throws SQLException {
        UUID userId = authService.register(req.email(), req.password(), req.fullName());
        return ApiResponse.ok("Account created successfully.", Map.of("userId", userId));
    }

    @PostMapping("/login")
    public ApiResponse<Map<String, String>> login(@Valid @RequestBody LoginRequest req) throws SQLException {
        String token = authService.login(req.email(), req.password());
        return ApiResponse.ok("Login successful.", Map.of("accessToken", token));
    }
}
