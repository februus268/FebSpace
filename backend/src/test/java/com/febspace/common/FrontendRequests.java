package com.febspace.common;

import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

public final class FrontendRequests {
    private FrontendRequests() {}

    public static MockHttpServletRequestBuilder get(String path, Object... args) {
        return MockMvcRequestBuilders.get(path, args).header("X-FebSpace-Key", "a".repeat(64));
    }

    public static MockHttpServletRequestBuilder post(String path, Object... args) {
        return MockMvcRequestBuilders.post(path, args).header("X-FebSpace-Key", "a".repeat(64));
    }
}
