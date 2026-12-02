package com.shelvesense.backend.order.service;

import com.shelvesense.backend.business.entity.Business;
import com.shelvesense.backend.business.repository.BusinessRepository;
import com.shelvesense.backend.common.dto.PageResponse;
import com.shelvesense.backend.common.exception.ApiException;
import com.shelvesense.backend.inventory.entity.InventoryItem;
import com.shelvesense.backend.inventory.repository.InventoryRepository;
import com.shelvesense.backend.listing.entity.ListingStatus;
import com.shelvesense.backend.listing.entity.SurplusListing;
import com.shelvesense.backend.listing.repository.SurplusListingRepository;
import com.shelvesense.backend.order.dto.OrderHistoryEntryResponse;
import com.shelvesense.backend.order.dto.OrderItemResponse;
import com.shelvesense.backend.order.dto.OrderLineRequest;
import com.shelvesense.backend.order.dto.OrderResponse;
import com.shelvesense.backend.order.dto.PlaceOrderRequest;
import com.shelvesense.backend.order.entity.CustomerOrder;
import com.shelvesense.backend.order.entity.OrderItem;
import com.shelvesense.backend.order.entity.OrderStatus;
import com.shelvesense.backend.order.entity.OrderStatusHistory;
import com.shelvesense.backend.order.entity.OrderView;
import com.shelvesense.backend.order.repository.OrderRepository;
import com.shelvesense.backend.user.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class OrderService {
    private final OrderRepository orders;
    private final BusinessRepository businesses;
    private final SurplusListingRepository listings;
    private final InventoryRepository inventory;

    public OrderService(OrderRepository orders,
                        BusinessRepository businesses,
                        SurplusListingRepository listings,
                        InventoryRepository inventory) {
        this.orders = orders;
        this.businesses = businesses;
        this.listings = listings;
        this.inventory = inventory;
    }

    @Transactional
    public OrderResponse place(PlaceOrderRequest request, User user) {
        Business buyer = requireBuyer(user);
        Set<UUID> listingIds = new HashSet<>();
        for (OrderLineRequest line : request.items()) {
            if (!listingIds.add(line.listingId())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "An order can contain each listing only once");
            }
        }

        List<SurplusListing> requestedListings = listings.findAllByIdInWithDetails(listingIds);
        if (requestedListings.size() != listingIds.size()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "One or more listings were not found");
        }
        Map<UUID, SurplusListing> listingById = new HashMap<>();
        requestedListings.forEach(listing -> listingById.put(listing.getId(), listing));

        Business seller = null;
        BigDecimal total = BigDecimal.ZERO.setScale(2);
        CustomerOrder order = new CustomerOrder();
        order.setBuyerBusiness(buyer);
        order.setStatus(OrderStatus.PENDING);

        for (OrderLineRequest line : request.items()) {
            SurplusListing listing = listingById.get(line.listingId());
            Business listingSeller = listing.getSellerBusiness();
            if (seller == null) {
                seller = listingSeller;
            } else if (!seller.getId().equals(listingSeller.getId())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "All order listings must belong to one seller");
            }
            if (buyer.getId().equals(listingSeller.getId())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "A business cannot order its own listing");
            }
            if (!listingSeller.isCanSell()) {
                throw new ApiException(HttpStatus.CONFLICT, "The listing's seller is not currently authorized to sell");
            }
            validateAvailableListing(listing, line.quantity());

            BigDecimal subtotal = listing.getDiscountedPrice()
                    .multiply(line.quantity())
                    .setScale(2, RoundingMode.HALF_UP);
            if (subtotal.signum() <= 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Order item total must be at least one cent");
            }
            ensureOrderAmountFits(subtotal);
            OrderItem item = new OrderItem();
            item.setListingId(listing.getId());
            item.setProductName(listing.getInventoryItem().getProduct().getName());
            item.setQuantity(line.quantity());
            item.setUnitPrice(listing.getDiscountedPrice());
            item.setSubtotal(subtotal);
            order.addItem(item);
            total = total.add(subtotal);
            ensureOrderAmountFits(total);
        }

        if (seller == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "An order must contain at least one listing");
        }
        order.setSellerBusiness(seller);
        order.setTotalAmount(total.setScale(2, RoundingMode.UNNECESSARY));
        recordTransition(order, null, OrderStatus.PENDING, buyer, null);
        return toResponse(orders.save(order));
    }

    @Transactional(readOnly = true)
    public PageResponse<OrderResponse> list(User user, OrderView view, int page, int size) {
        Business business = business(user);
        PageRequest pageable = PageRequest.of(
                page,
                size,
                Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id"))
        );

        return switch (view) {
            case BUYER -> PageResponse.from(
                    orders.findByBuyerBusinessId(requireBuyer(business).getId(), pageable),
                    this::toResponse
            );
            case SELLER -> PageResponse.from(
                    orders.findBySellerBusinessId(requireSeller(business).getId(), pageable),
                    this::toResponse
            );
            case ALL -> PageResponse.from(listVisibleToBusiness(business, pageable), this::toResponse);
        };
    }

    @Transactional(readOnly = true)
    public OrderResponse get(UUID id, User user) {
        CustomerOrder order = orders.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Order not found"));
        Business business = business(user);
        boolean buyer = order.getBuyerBusiness().getId().equals(business.getId());
        boolean seller = order.getSellerBusiness().getId().equals(business.getId());
        if (!buyer && !seller) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Order not found");
        }
        if (buyer) {
            requireBuyer(business);
        }
        if (seller) {
            requireSeller(business);
        }
        return toResponse(order);
    }

    @Transactional
    public OrderResponse accept(UUID id, User user) {
        Business seller = requireSeller(user);
        CustomerOrder order = orders.findByIdForUpdate(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Order not found"));
        requireOrderSeller(order, seller);
        requireStatus(order, OrderStatus.PENDING);

        List<OrderItem> orderItems = order.getItems();
        List<UUID> listingIds = orderItems.stream()
                .map(OrderItem::getListingId)
                .distinct()
                .sorted()
                .toList();
        List<UUID> inventoryIds = listings.findInventoryItemIdsByIdIn(listingIds).stream()
                .distinct()
                .sorted()
                .toList();
        if (listingIds.size() != orderItems.size() || inventoryIds.isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT, "Order items are no longer available");
        }

        List<InventoryItem> lockedInventory = inventory.findAllByIdInForUpdate(inventoryIds);
        Map<UUID, InventoryItem> inventoryById = new HashMap<>();
        lockedInventory.forEach(item -> inventoryById.put(item.getId(), item));
        if (inventoryById.size() != inventoryIds.size()) {
            throw new ApiException(HttpStatus.CONFLICT, "Order inventory is no longer available");
        }

        List<SurplusListing> lockedListings = listings.findAllByIdInWithDetails(listingIds);
        Map<UUID, SurplusListing> listingById = new HashMap<>();
        lockedListings.forEach(listing -> listingById.put(listing.getId(), listing));
        if (listingById.size() != listingIds.size()) {
            throw new ApiException(HttpStatus.CONFLICT, "Order listings are no longer available");
        }

        Map<UUID, BigDecimal> requestedByInventory = new LinkedHashMap<>();
        for (OrderItem orderItem : orderItems) {
            SurplusListing listing = listingById.get(orderItem.getListingId());
            InventoryItem inventoryItem = inventoryById.get(listing.getInventoryItem().getId());
            if (inventoryItem == null
                    || !listing.getSellerBusiness().getId().equals(seller.getId())
                    || listing.getStatus() != ListingStatus.ACTIVE
                    || isExpired(listing.getExpiryDate())
                    || isExpired(inventoryItem.getExpiryDate())
                    || inventoryItem.getQuantity().signum() <= 0
                    || listing.getQuantityAvailable().compareTo(orderItem.getQuantity()) < 0
                    || inventoryItem.getUnitPrice().signum() <= 0) {
                throw new ApiException(HttpStatus.CONFLICT, "Order cannot be fulfilled from current inventory");
            }
            requestedByInventory.merge(inventoryItem.getId(), orderItem.getQuantity(), BigDecimal::add);
        }

        for (Map.Entry<UUID, BigDecimal> requested : requestedByInventory.entrySet()) {
            if (inventoryById.get(requested.getKey()).getQuantity().compareTo(requested.getValue()) < 0) {
                throw new ApiException(HttpStatus.CONFLICT, "Insufficient inventory to accept the order");
            }
        }

        Map<UUID, BigDecimal> requestedByListing = new HashMap<>();
        for (OrderItem orderItem : orderItems) {
            requestedByListing.merge(orderItem.getListingId(), orderItem.getQuantity(), BigDecimal::add);
        }
        List<SurplusListing> activeListings = listings.findByInventoryItemIdsAndStatus(
                inventoryIds, ListingStatus.ACTIVE
        );
        for (Map.Entry<UUID, BigDecimal> requested : requestedByInventory.entrySet()) {
            inventoryById.get(requested.getKey()).setQuantity(
                    inventoryById.get(requested.getKey()).getQuantity().subtract(requested.getValue())
            );
        }
        for (Map.Entry<UUID, BigDecimal> requested : requestedByListing.entrySet()) {
            SurplusListing listing = listingById.get(requested.getKey());
            BigDecimal remaining = listing.getQuantityAvailable().subtract(requested.getValue());
            listing.setQuantityAvailable(remaining);
            if (remaining.signum() == 0) {
                listing.setStatus(ListingStatus.SOLD_OUT);
            }
        }
        for (SurplusListing listing : activeListings) {
            InventoryItem inventoryItem = inventoryById.get(listing.getInventoryItem().getId());
            if (inventoryItem.getQuantity().signum() == 0) {
                listing.setStatus(ListingStatus.SOLD_OUT);
            }
        }

        transition(order, OrderStatus.ACCEPTED, seller, null);
        return toResponse(order);
    }

    @Transactional
    public OrderResponse reject(UUID id, String reason, User user) {
        Business seller = requireSeller(user);
        CustomerOrder order = orderForUpdate(id);
        requireOrderSeller(order, seller);
        requireStatus(order, OrderStatus.PENDING);
        transition(order, OrderStatus.REJECTED, seller, reason.strip());
        return toResponse(order);
    }

    @Transactional
    public OrderResponse cancel(UUID id, User user) {
        Business buyer = requireBuyer(user);
        CustomerOrder order = orderForUpdate(id);
        if (!order.getBuyerBusiness().getId().equals(buyer.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the buyer can cancel this order");
        }
        requireStatus(order, OrderStatus.PENDING);
        transition(order, OrderStatus.CANCELLED, buyer, null);
        return toResponse(order);
    }

    @Transactional
    public OrderResponse complete(UUID id, User user) {
        Business seller = requireSeller(user);
        CustomerOrder order = orderForUpdate(id);
        requireOrderSeller(order, seller);
        requireStatus(order, OrderStatus.ACCEPTED);
        transition(order, OrderStatus.COMPLETED, seller, null);
        return toResponse(order);
    }

    private Page<CustomerOrder> listVisibleToBusiness(Business business, PageRequest pageable) {
        if (business.isCanBuy() && business.isCanSell()) {
            return orders.findVisibleToBusiness(business.getId(), pageable);
        }
        if (business.isCanBuy()) {
            return orders.findByBuyerBusinessId(business.getId(), pageable);
        }
        if (business.isCanSell()) {
            return orders.findBySellerBusinessId(business.getId(), pageable);
        }
        throw new ApiException(HttpStatus.FORBIDDEN, "Buyer or seller capability is required");
    }

    private CustomerOrder orderForUpdate(UUID id) {
        return orders.findByIdForUpdate(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Order not found"));
    }

    private void validateAvailableListing(SurplusListing listing, BigDecimal quantity) {
        InventoryItem item = listing.getInventoryItem();
        if (listing.getStatus() != ListingStatus.ACTIVE
                || isExpired(listing.getExpiryDate())
                || isExpired(item.getExpiryDate())
                || item.getQuantity().signum() <= 0
                || listing.getQuantityAvailable().compareTo(quantity) < 0) {
            throw new ApiException(HttpStatus.CONFLICT, "Listing does not have the requested available quantity");
        }
    }

    private void requireStatus(CustomerOrder order, OrderStatus expected) {
        if (order.getStatus() != expected) {
            throw new ApiException(HttpStatus.CONFLICT, "Order must be " + expected + " to perform this action");
        }
    }

    private void requireOrderSeller(CustomerOrder order, Business seller) {
        if (!order.getSellerBusiness().getId().equals(seller.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the order's seller can manage it");
        }
    }

    private Business requireBuyer(User user) {
        return requireBuyer(business(user));
    }

    private Business requireBuyer(Business business) {
        if (!business.isCanBuy()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Buyer capability is required");
        }
        return business;
    }

    private Business requireSeller(User user) {
        return requireSeller(business(user));
    }

    private Business requireSeller(Business business) {
        if (!business.isCanSell()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Seller capability is required");
        }
        return business;
    }

    private Business business(User user) {
        return businesses.findById(user.getBusiness().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Business not found"));
    }

    private void transition(CustomerOrder order, OrderStatus next, Business actor, String note) {
        OrderStatus previous = order.getStatus();
        recordTransition(order, previous, next, actor, note);
        order.setStatus(next);
    }

    private void recordTransition(CustomerOrder order,
                                  OrderStatus previous,
                                  OrderStatus next,
                                  Business actor,
                                  String note) {
        OrderStatusHistory event = new OrderStatusHistory();
        event.setFromStatus(previous);
        event.setToStatus(next);
        event.setActorBusiness(actor);
        event.setNote(note);
        order.addHistory(event);
    }

    private boolean isExpired(LocalDate expiryDate) {
        return expiryDate != null && expiryDate.isBefore(LocalDate.now());
    }

    private void ensureOrderAmountFits(BigDecimal amount) {
        if (amount.precision() - amount.scale() > 17) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Order amount exceeds the supported maximum");
        }
    }

    private OrderResponse toResponse(CustomerOrder order) {
        List<OrderItemResponse> items = order.getItems().stream()
                .map(item -> new OrderItemResponse(
                        item.getListingId(),
                        item.getProductName(),
                        item.getQuantity(),
                        item.getUnitPrice(),
                        item.getSubtotal()
                ))
                .toList();
        List<OrderHistoryEntryResponse> history = order.getHistory().stream()
                .map(event -> new OrderHistoryEntryResponse(
                        event.getFromStatus(),
                        event.getToStatus(),
                        event.getActorBusiness().getId(),
                        event.getNote(),
                        event.getCreatedAt()
                ))
                .toList();
        return new OrderResponse(
                order.getId(),
                order.getBuyerBusiness().getId(),
                order.getBuyerBusiness().getBusinessName(),
                order.getSellerBusiness().getId(),
                order.getSellerBusiness().getBusinessName(),
                order.getTotalAmount(),
                order.getStatus(),
                items,
                history,
                order.getCreatedAt(),
                order.getUpdatedAt()
        );
    }
}
