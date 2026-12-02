package com.shelvesense.backend.order.dto;

import com.shelvesense.backend.order.entity.OrderStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record OrderResponse(
        UUID id,
        UUID buyerBusinessId,
        String buyerBusinessName,
        UUID sellerBusinessId,
        String sellerBusinessName,
        BigDecimal totalAmount,
        OrderStatus status,
        List<OrderItemResponse> items,
        List<OrderHistoryEntryResponse> history,
        Instant createdAt,
        Instant updatedAt
) {}
