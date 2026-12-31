package com.febspace.common.exception;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.springframework.validation.BeanPropertyBindingResult;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;

class GlobalExceptionHandlerTest {
    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void businessError_preservesLoginMessage() {
        var error = new IllegalArgumentException("Invalid email or password.");
        var response = handler.handleBusinessError(error);

        assertEquals(400, response.getStatusCode().value());
        assertEquals(error.getMessage(), response.getBody().message());
    }

    @Test
    void validationError_usesEnglishFallbackWhenMessageIsMissing() {
        var binding = new BeanPropertyBindingResult(new Object(), "request");
        var error = mock(MethodArgumentNotValidException.class);
        when(error.getBindingResult()).thenReturn(binding);

        assertEquals("Invalid input.", handler.handleValidationError(error).getBody().message());
        binding.addError(new FieldError("request", "email", null));
        assertEquals("Invalid input.", handler.handleValidationError(error).getBody().message());
        binding.addError(new FieldError("request", "password", "Password is required."));
        assertEquals("password: Password is required.", handler.handleValidationError(error).getBody().message());
    }
}
