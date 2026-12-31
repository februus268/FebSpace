package com.febspace.common.operations;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
@RequiredArgsConstructor
public class ErrorMonitor extends OncePerRequestFilter {
    private final Operations operations;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        try {
            chain.doFilter(request, response);
            if (response.getStatus() >= 500) operations.record("API failure");
            if (response.getStatus() == 429) operations.record("Requests throttled");
        } catch (ServletException | RuntimeException ex) {
            operations.record("Unhandled API error");
            throw ex;
        }
    }
}
