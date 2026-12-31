package com.febspace.identity.internal;

import java.io.IOException;
import java.util.Locale;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriComponentsBuilder;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

@Component
@Slf4j
public class OAuth2LoginSuccessHandler implements AuthenticationSuccessHandler {

    private final AuthService authService;
    private final OAuthExchange exchange;
    private final String redirectUri;

    public OAuth2LoginSuccessHandler(
            AuthService authService,
            OAuthExchange exchange,
            @Value("${febspace.security.oauth2-redirect-uri:http://localhost:3000/auth/callback}") String redirectUri) {
        this.authService = authService;
        this.exchange = exchange;
        this.redirectUri = redirectUri;
    }

    @Override
    public void onAuthenticationSuccess(
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication) throws IOException, ServletException {
        String target = redirectUri + "?error=oauth";
        HttpSession session = request.getSession(false);
        try {
            if (session != null && session.getAttribute(OAuthExchange.CHALLENGE) instanceof String challenge
                    && authentication instanceof OAuth2AuthenticationToken oauth) {
                String token = login(oauth);
                target = UriComponentsBuilder.fromUriString(redirectUri)
                        .queryParam("code", exchange.issue(challenge, token)).build().toUriString();
            }
        } catch (java.sql.SQLException ex) {
            log.warn("OAuth account could not be saved (SQL state {})", ex.getSQLState());
            if ("23505".equals(ex.getSQLState())) target = redirectUri + "?error=existing";
        } catch (ServletException | RuntimeException ex) {
            log.warn("OAuth login failed ({})", ex.getClass().getSimpleName());
        } finally {
            if (session != null) session.invalidate();
        }
        response.sendRedirect(target);
    }

    public void onFailure(HttpServletRequest request, HttpServletResponse response,
            org.springframework.security.core.AuthenticationException failure) throws IOException {
        HttpSession session = request.getSession(false);
        if (session != null) session.invalidate();
        response.sendRedirect(redirectUri + "?error=oauth");
    }

    private String login(OAuth2AuthenticationToken oauth) throws ServletException, java.sql.SQLException {
        OAuth2User principal = oauth.getPrincipal();
        String provider = providerFor(oauth.getAuthorizedClientRegistrationId());
        String providerId = providerId(provider, principal.getAttributes());
        String email = requiredAttribute(principal, "email");
        String fullName = fullName(provider, principal);
        String avatarUrl = optionalAttribute(principal, provider.equals("GOOGLE") ? "picture" : "avatar_url");

        if (provider.equals("GOOGLE") && !Boolean.TRUE.equals(principal.getAttribute("email_verified"))) {
            throw new ServletException("The Google account email has not been verified.");
        }

        return authService.loginWithProvider(email, fullName, provider, providerId, avatarUrl);
    }

    private static String providerFor(String registrationId) throws ServletException {
        return switch (registrationId.toLowerCase(Locale.ROOT)) {
            case "google" -> "GOOGLE";
            case "github" -> "GITHUB";
            default -> throw new ServletException("Unsupported OAuth provider.");
        };
    }

    private static String providerId(String provider, Map<String, Object> attributes) throws ServletException {
        Object value = attributes.get(provider.equals("GOOGLE") ? "sub" : "id");
        if (value instanceof Number number) {
            return number.toString();
        }
        if (value instanceof String id && !id.isBlank()) {
            return id;
        }
        throw new ServletException("The OAuth provider did not return a valid account ID.");
    }

    private static String fullName(String provider, OAuth2User principal) throws ServletException {
        String name = optionalAttribute(principal, "name");
        if (name == null && provider.equals("GITHUB")) {
            name = optionalAttribute(principal, "login");
        }
        if (name == null) {
            throw new ServletException("The OAuth provider did not return a display name.");
        }
        return name;
    }

    private static String requiredAttribute(OAuth2User principal, String name) throws ServletException {
        String value = optionalAttribute(principal, name);
        if (value == null) {
            throw new ServletException("The OAuth provider did not return " + name + ".");
        }
        return value;
    }

    private static String optionalAttribute(OAuth2User principal, String name) {
        Object value = principal.getAttributes().get(name);
        if (value instanceof String text && !text.isBlank()) {
            return text;
        }
        return null;
    }
}
