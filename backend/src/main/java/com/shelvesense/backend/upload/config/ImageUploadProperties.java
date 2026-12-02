package com.shelvesense.backend.upload.config;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.util.unit.DataSize;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "app.uploads")
public record ImageUploadProperties(
        @NotBlank String directory,
        @NotBlank String publicBaseUrl,
        @NotNull DataSize maxFileSize
) {}
