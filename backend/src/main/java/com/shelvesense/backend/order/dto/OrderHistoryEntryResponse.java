package com.shelvesense.backend.order.dto;

import com.shelvesense.backend.order.entity.OrderStatus;

import java.time.Instant;
import java.util.UUID;

public record OrderHistoryEntryResponse(
        OrderStatus fromStatus,
        OrderStatus toStatus,
        UUID actorBusinessId,
        String note,
        Instant createdAt
) {}
