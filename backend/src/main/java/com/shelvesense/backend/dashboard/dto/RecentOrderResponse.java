package com.shelvesense.backend.dashboard.dto;

import com.shelvesense.backend.order.entity.OrderStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record RecentOrderResponse(
        UUID id,
        String role,
        String counterpartyBusinessName,
        OrderStatus status,
        BigDecimal totalAmount,
        Instant createdAt
) {}
