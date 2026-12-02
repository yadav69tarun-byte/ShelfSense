package com.shelvesense.backend.dashboard.repository;

import com.shelvesense.backend.dashboard.dto.InventorySummaryResponse;
import com.shelvesense.backend.dashboard.dto.ListingSummaryResponse;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.UUID;

@Repository
public class DashboardMetricsRepository {
    private static final String INVENTORY_SUMMARY_SQL = """
            select count(*) as total_items,
                   coalesce(sum(quantity), 0) as total_quantity,
                   count(*) filter (where status = 'ACTIVE') as active_items,
                   count(*) filter (where status = 'LOW_STOCK') as low_stock_items,
                   count(*) filter (where status = 'OUT_OF_STOCK') as out_of_stock_items
            from inventory_items
            where business_id = ?
            """;

    private static final String LISTING_SUMMARY_SQL = """
            select count(*) filter (
                       where listing.status = 'ACTIVE'
                         and listing.quantity_available > 0
                         and inventory.quantity > 0
                         and seller.can_sell
                         and (listing.expiry_date is null or listing.expiry_date >= ?)
                         and (inventory.expiry_date is null or inventory.expiry_date >= ?)
                   ) as active_listings,
                   count(*) filter (
                       where listing.status = 'EXPIRED'
                          or (listing.status in ('ACTIVE', 'PAUSED')
                              and (listing.expiry_date < ? or inventory.expiry_date < ?))
                   ) as expired_listings,
                   count(*) filter (
                       where listing.status = 'PAUSED'
                         and (listing.expiry_date is null or listing.expiry_date >= ?)
                         and (inventory.expiry_date is null or inventory.expiry_date >= ?)
                   ) as paused_listings,
                   count(*) filter (where listing.status = 'SOLD_OUT') as sold_out_listings
            from surplus_listings listing
            join inventory_items inventory on inventory.id = listing.inventory_item_id
            join businesses seller on seller.id = listing.seller_business_id
            where listing.seller_business_id = ?
            """;

    private static final String ORDER_SUMMARY_SQL = """
            select count(*) filter (where status = 'PENDING') as pending_orders,
                   count(*) filter (where status = 'ACCEPTED') as accepted_orders,
                   count(*) filter (where status = 'COMPLETED') as completed_orders,
                   coalesce(sum(total_amount) filter (
                       where seller_business_id = ? and status in ('ACCEPTED', 'COMPLETED')
                   ), 0) as total_sales,
                   coalesce(sum(total_amount) filter (
                       where buyer_business_id = ? and status in ('ACCEPTED', 'COMPLETED')
                   ), 0) as total_purchases
            from orders
            where buyer_business_id = ? or seller_business_id = ?
            """;

    private final JdbcTemplate jdbc;

    public DashboardMetricsRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public long countProducts(UUID businessId) {
        Long count = jdbc.queryForObject(
                "select count(*) from products where created_by_business_id = ?",
                Long.class,
                businessId
        );
        return count == null ? 0 : count;
    }

    public InventorySummaryResponse inventorySummary(UUID businessId) {
        return jdbc.queryForObject(INVENTORY_SUMMARY_SQL, (result, row) -> new InventorySummaryResponse(
                result.getLong("total_items"),
                result.getBigDecimal("total_quantity"),
                result.getLong("active_items"),
                result.getLong("low_stock_items"),
                result.getLong("out_of_stock_items")
        ), businessId);
    }

    public ListingSummaryResponse listingSummary(UUID businessId, LocalDate today) {
        return jdbc.queryForObject(LISTING_SUMMARY_SQL, (result, row) -> new ListingSummaryResponse(
                result.getLong("active_listings"),
                result.getLong("expired_listings"),
                result.getLong("paused_listings"),
                result.getLong("sold_out_listings")
        ), today, today, today, today, today, today, businessId);
    }

    public OrderSummary orderSummary(UUID businessId) {
        return jdbc.queryForObject(ORDER_SUMMARY_SQL, (result, row) -> new OrderSummary(
                result.getLong("pending_orders"),
                result.getLong("accepted_orders"),
                result.getLong("completed_orders"),
                result.getBigDecimal("total_sales"),
                result.getBigDecimal("total_purchases")
        ), businessId, businessId, businessId, businessId);
    }

    public record OrderSummary(
            long pendingOrders,
            long acceptedOrders,
            long completedOrders,
            java.math.BigDecimal totalSales,
            java.math.BigDecimal totalPurchases
    ) {}
}
