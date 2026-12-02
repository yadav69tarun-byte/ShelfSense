package com.shelvesense.backend.listing.dto;

import com.shelvesense.backend.listing.entity.ListingStatus;
import com.shelvesense.backend.product.dto.ProductResponse;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record SurplusListingResponse(
        UUID id,
        UUID inventoryItemId,
        UUID sellerBusinessId,
        String sellerBusinessName,
        String sellerCity,
        String sellerState,
        ProductResponse product,
        BigDecimal quantityAvailable,
        BigDecimal originalPrice,
        BigDecimal discountedPrice,
        BigDecimal discountPercentage,
        String reason,
        String imageUrl,
        LocalDate expiryDate,
        ListingStatus status,
        Instant createdAt,
        Instant updatedAt
) {}
