package com.shelvesense.backend.dashboard.dto;

import java.math.BigDecimal;

public record InventorySummaryResponse(
        long totalItems,
        BigDecimal totalQuantity,
        long activeItems,
        long lowStockItems,
        long outOfStockItems
) {}
