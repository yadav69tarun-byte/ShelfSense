package com.shelvesense.backend.order.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.util.UUID;

public record OrderLineRequest(
        @NotNull UUID listingId,
        @NotNull @DecimalMin("0.001") @Digits(integer = 16, fraction = 3) BigDecimal quantity
) {}
