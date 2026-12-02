package com.shelvesense.backend.product.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ProductRequest(
        @NotBlank @Size(max = 255) String name,
        @NotBlank @Size(max = 100) String sku,
        @NotBlank @Size(max = 100) String category,
        @Size(max = 2000) String description,
        @NotBlank @Size(max = 30) String unit,
        @Size(max = 1000) String imageUrl
) {}
