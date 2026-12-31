package com.febspace.identity.api;

import com.febspace.common.response.ApiResponse;
import com.febspace.identity.internal.AuthService;
import com.febspace.identity.internal.AuthService.Profile;
import java.sql.SQLException;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class UserController {
    private final AuthService authService;

    @GetMapping("/api/v1/users/me")
    public ApiResponse<Profile> me(@AuthenticationPrincipal Jwt jwt) throws SQLException {
        return ApiResponse.ok("Profile retrieved successfully.",
                authService.getProfile(UUID.fromString(jwt.getSubject())));
    }
}
