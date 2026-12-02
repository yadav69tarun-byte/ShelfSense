package com.shelvesense.backend.dashboard.service;

import com.shelvesense.backend.common.dto.PageResponse;
import com.shelvesense.backend.dashboard.dto.DashboardSummaryResponse;
import com.shelvesense.backend.dashboard.dto.InventorySummaryResponse;
import com.shelvesense.backend.dashboard.dto.ListingSummaryResponse;
import com.shelvesense.backend.dashboard.dto.RecentOrderResponse;
import com.shelvesense.backend.dashboard.repository.DashboardMetricsRepository;
import com.shelvesense.backend.order.entity.CustomerOrder;
import com.shelvesense.backend.order.repository.OrderRepository;
import com.shelvesense.backend.user.entity.User;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.UUID;

@Service
public class DashboardService {
    private final DashboardMetricsRepository metrics;
    private final OrderRepository orders;

    public DashboardService(DashboardMetricsRepository metrics, OrderRepository orders) {
        this.metrics = metrics;
        this.orders = orders;
    }

    @Transactional(readOnly = true)
    public DashboardSummaryResponse summary(User user) {
        UUID businessId = businessId(user);
        InventorySummaryResponse inventory = metrics.inventorySummary(businessId);
        ListingSummaryResponse listings = metrics.listingSummary(businessId, LocalDate.now());
        DashboardMetricsRepository.OrderSummary orderSummary = metrics.orderSummary(businessId);
        return new DashboardSummaryResponse(
                metrics.countProducts(businessId),
                inventory.totalQuantity(),
                inventory.totalItems(),
                inventory.lowStockItems(),
                listings.activeListings(),
                listings.expiredListings(),
                orderSummary.pendingOrders() + orderSummary.acceptedOrders(),
                orderSummary.pendingOrders(),
                orderSummary.acceptedOrders(),
                orderSummary.completedOrders(),
                orderSummary.totalSales(),
                orderSummary.totalPurchases()
        );
    }

    @Transactional(readOnly = true)
    public InventorySummaryResponse inventorySummary(User user) {
        return metrics.inventorySummary(businessId(user));
    }

    @Transactional(readOnly = true)
    public ListingSummaryResponse listingSummary(User user) {
        return metrics.listingSummary(businessId(user), LocalDate.now());
    }

    @Transactional(readOnly = true)
    public PageResponse<RecentOrderResponse> recentOrders(User user, int page, int size) {
        UUID businessId = businessId(user);
        PageRequest pageable = PageRequest.of(
                page,
                size,
                Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id"))
        );
        return PageResponse.from(orders.findVisibleToBusiness(businessId, pageable), order -> toRecentOrder(order, businessId));
    }

    private UUID businessId(User user) {
        return user.getBusiness().getId();
    }

    private RecentOrderResponse toRecentOrder(CustomerOrder order, UUID businessId) {
        boolean buyer = order.getBuyerBusiness().getId().equals(businessId);
        return new RecentOrderResponse(
                order.getId(),
                buyer ? "BUYER" : "SELLER",
                buyer ? order.getSellerBusiness().getBusinessName() : order.getBuyerBusiness().getBusinessName(),
                order.getStatus(),
                order.getTotalAmount(),
                order.getCreatedAt()
        );
    }
}
