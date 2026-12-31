package com.febspace.common.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Set;
import org.springframework.web.filter.OncePerRequestFilter;

final class FrontendAccessFilter extends OncePerRequestFilter {
    private static final String HEADER = "X-FebSpace-Key";
    private static final Set<String> OAUTH_ROUTES = Set.of(
            "/api/v1/auth/oauth/start/google", "/api/v1/auth/oauth/start/github",
            "/oauth2/authorization/google", "/oauth2/authorization/github",
            "/login/oauth2/code/google", "/login/oauth2/code/github");
    private final byte[] expected;

    FrontendAccessFilter(String key) {
        if (key == null || !key.matches("[a-fA-F0-9]{64}")) {
            throw new IllegalStateException("Set FEBSPACE_SERVICE_KEY to 32 random bytes encoded as hex.");
        }
        expected = key.getBytes(StandardCharsets.US_ASCII);
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        // Browser redirects carry OAuth state. PayOS signs the POST body.
        return ("GET".equals(request.getMethod()) && OAUTH_ROUTES.contains(path))
                || ("POST".equals(request.getMethod()) && "/api/v1/payments/webhook".equals(path));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String supplied = request.getHeader(HEADER);
        if (supplied == null || !MessageDigest.isEqual(expected, supplied.getBytes(StandardCharsets.US_ASCII))) {
            response.setHeader("Cache-Control", "no-store");
            response.setStatus(HttpServletResponse.SC_NOT_FOUND);
            return;
        }
        chain.doFilter(request, response);
    }
}
