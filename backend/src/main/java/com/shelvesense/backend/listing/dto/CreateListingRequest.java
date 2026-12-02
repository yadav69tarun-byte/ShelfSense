package com.shelvesense.backend.listing.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.UUID;

public record CreateListingRequest(
        @NotNull UUID inventoryItemId,
        @NotNull @DecimalMin("0.001") @Digits(integer = 16, fraction = 3) BigDecimal quantityAvailable,
        @NotNull @DecimalMin("0.01") @Digits(integer = 17, fraction = 2) BigDecimal discountedPrice,
        @NotBlank @Size(max = 100) String reason,
        @Size(max = 1000) String imageUrl
) {}
