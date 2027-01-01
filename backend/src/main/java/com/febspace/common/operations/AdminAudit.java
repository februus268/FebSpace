package com.febspace.common.operations;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.HandlerMapping;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Component
@Slf4j
@RequiredArgsConstructor
public class AdminAudit implements WebMvcConfigurer, HandlerInterceptor {
    private final JdbcTemplate db;

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(this).addPathPatterns("/api/v1/admin/**");
    }

    @Override
    public void afterCompletion(HttpServletRequest req, HttpServletResponse res, Object handler, Exception ex) {
        if (!java.util.Set.of("POST","PUT","PATCH","DELETE").contains(req.getMethod())
                || !(req.getUserPrincipal() instanceof JwtAuthenticationToken jwt)) return;
        Object pattern = req.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);
        if (pattern == null) return;
        var vars = req.getAttribute(HandlerMapping.URI_TEMPLATE_VARIABLES_ATTRIBUTE);
        UUID target = null;
        if (vars instanceof Map<?,?> values && values.get("id") instanceof String value) {
            try { target = UUID.fromString(value); } catch (IllegalArgumentException ignored) {}
        }
        try {
            db.update("INSERT INTO admin_audit(actor,action,target,status) VALUES(?,?,?,?)",
                    UUID.fromString(jwt.getToken().getSubject()), req.getMethod() + " " + pattern,
                    target, ex == null ? res.getStatus() : 500);
        } catch (RuntimeException failure) {
            log.error("Admin audit unavailable for {}", pattern);
        }
    }
}
