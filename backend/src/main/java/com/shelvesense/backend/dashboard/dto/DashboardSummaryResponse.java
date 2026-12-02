package com.shelvesense.backend.dashboard.dto;

import java.math.BigDecimal;

public record DashboardSummaryResponse(
        long totalProducts,
        BigDecimal totalInventoryQuantity,
        long totalInventoryItems,
        long lowStockItems,
        long activeListings,
        long expiredListings,
        long activeOrders,
        long pendingOrders,
        long acceptedOrders,
        long completedOrders,
        BigDecimal totalSales,
        BigDecimal totalPurchases
) {}
