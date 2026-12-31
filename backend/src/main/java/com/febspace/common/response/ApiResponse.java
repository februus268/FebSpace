package com.febspace.common.response;

import java.time.Instant;

public record ApiResponse<T>(int status, String message, T data, Instant timestamp) {
    public static <T> ApiResponse<T> ok(String message, T data) {
        return new ApiResponse<>(200, message, data, Instant.now());
    }
}
