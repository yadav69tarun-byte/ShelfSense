package com.shelvesense.backend.common.exception;

import com.shelvesense.backend.common.dto.ApiError;
import org.springframework.http.HttpStatus;

import java.util.List;

public class ApiException extends RuntimeException {
    private final HttpStatus status;
    private final List<ApiError> errors;

    public ApiException(HttpStatus status, String message) {
        this(status, message, List.of());
    }

    public ApiException(HttpStatus status, String message, List<ApiError> errors) {
        super(message);
        this.status = status;
        this.errors = List.copyOf(errors);
    }

    public HttpStatus getStatus() { return status; }
    public List<ApiError> getErrors() { return errors; }
}
