package com.shelvesense.backend.dashboard.controller;

import com.shelvesense.backend.common.dto.ApiResponse;
import com.shelvesense.backend.common.dto.PageResponse;
import com.shelvesense.backend.dashboard.dto.DashboardSummaryResponse;
import com.shelvesense.backend.dashboard.dto.InventorySummaryResponse;
import com.shelvesense.backend.dashboard.dto.ListingSummaryResponse;
import com.shelvesense.backend.dashboard.dto.RecentOrderResponse;
import com.shelvesense.backend.dashboard.service.DashboardService;
import com.shelvesense.backend.user.entity.User;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {
    private final DashboardService dashboard;

    public DashboardController(DashboardService dashboard) {
        this.dashboard = dashboard;
    }

    @GetMapping("/summary")
    public ResponseEntity<ApiResponse<DashboardSummaryResponse>> summary(@AuthenticationPrincipal User user) {
        return ResponseEntity.ok(ApiResponse.success("Dashboard summary retrieved", dashboard.summary(user)));
    }

    @GetMapping("/recent-orders")
    public ResponseEntity<ApiResponse<PageResponse<RecentOrderResponse>>> recentOrders(
            @AuthenticationPrincipal User user,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "10") @Min(1) @Max(100) int size) {
        return ResponseEntity.ok(ApiResponse.success(
                "Recent orders retrieved",
                dashboard.recentOrders(user, page, size)
        ));
    }

    @GetMapping("/inventory-summary")
    public ResponseEntity<ApiResponse<InventorySummaryResponse>> inventorySummary(
            @AuthenticationPrincipal User user) {
        return ResponseEntity.ok(ApiResponse.success(
                "Inventory summary retrieved",
                dashboard.inventorySummary(user)
        ));
    }

    @GetMapping("/listing-summary")
    public ResponseEntity<ApiResponse<ListingSummaryResponse>> listingSummary(
            @AuthenticationPrincipal User user) {
        return ResponseEntity.ok(ApiResponse.success(
                "Listing summary retrieved",
                dashboard.listingSummary(user)
        ));
    }
}
