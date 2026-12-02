package com.shelvesense.backend.inventory.dto;

import com.shelvesense.backend.product.dto.ProductRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public record InventoryRequest(
        @NotNull @Valid ProductRequest product,
        @NotNull @DecimalMin("0.000") @Digits(integer = 16, fraction = 3) BigDecimal quantity,
        @NotNull @DecimalMin("0.00") @Digits(integer = 17, fraction = 2) BigDecimal unitPrice,
        @NotBlank @Size(max = 100) String batchNumber,
        LocalDate expiryDate
) {}
