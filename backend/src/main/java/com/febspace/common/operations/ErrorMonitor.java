package com.febspace.common.operations;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerMapping;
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
            if (response.getStatus() >= 500) failure(request, Integer.toString(response.getStatus()));
            if (response.getStatus() == 429) operations.record("Requests throttled");
        } catch (ServletException | RuntimeException ex) {
            Throwable root = ex;
            for (int i=0; i<10 && root.getCause()!=null; i++) root=root.getCause();
            failure(request,root.getClass().getSimpleName());
            throw ex;
        }
    }

    // Only application method and exception names. Never store URLs, messages or user data.
    private void failure(HttpServletRequest request, String reason) {
        Object handler = request.getAttribute(HandlerMapping.BEST_MATCHING_HANDLER_ATTRIBUTE);
        String method = handler instanceof HandlerMethod h ? h.getMethod().getName() : "filter";
        String event = "API " + method + " / " + reason;
        operations.record(event.substring(0, Math.min(48,event.length())));
    }
}
