package com.shelvesense.backend.listing.service;

import com.shelvesense.backend.business.entity.Business;
import com.shelvesense.backend.business.repository.BusinessRepository;
import com.shelvesense.backend.common.dto.PageResponse;
import com.shelvesense.backend.common.exception.ApiException;
import com.shelvesense.backend.inventory.entity.InventoryItem;
import com.shelvesense.backend.inventory.repository.InventoryRepository;
import com.shelvesense.backend.listing.dto.CreateListingRequest;
import com.shelvesense.backend.listing.dto.ListingStatusRequest;
import com.shelvesense.backend.listing.dto.SurplusListingResponse;
import com.shelvesense.backend.listing.dto.UpdateListingRequest;
import com.shelvesense.backend.listing.entity.ListingStatus;
import com.shelvesense.backend.listing.entity.SurplusListing;
import com.shelvesense.backend.listing.repository.SurplusListingRepository;
import com.shelvesense.backend.product.dto.ProductResponse;
import com.shelvesense.backend.user.entity.User;
import com.shelvesense.backend.user.entity.UserRole;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.Locale;
import java.util.UUID;

@Service
public class SurplusListingService {
    private final SurplusListingRepository listings;
    private final InventoryRepository inventory;
    private final BusinessRepository businesses;

    public SurplusListingService(SurplusListingRepository listings,
                                 InventoryRepository inventory,
                                 BusinessRepository businesses) {
        this.listings = listings;
        this.inventory = inventory;
        this.businesses = businesses;
    }

    @Transactional(readOnly = true)
    public PageResponse<SurplusListingResponse> browse(User user,
                                                       String search,
                                                       String category,
                                                       String city,
                                                       UUID sellerBusinessId,
                                                       BigDecimal minPrice,
                                                       BigDecimal maxPrice,
                                                       BigDecimal minDiscount,
                                                       int page,
                                                       int size,
                                                       String sortBy,
                                                       String sortDirection) {
        requireMarketplaceAccess(business(user), user);
        if (minPrice != null && maxPrice != null && minPrice.compareTo(maxPrice) > 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "minPrice cannot exceed maxPrice");
        }

        String property = switch (sortBy) {
            case "price" -> "discountedPrice";
            case "createdAt" -> "createdAt";
            case "discountPercentage" -> "discountPercentage";
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "Unsupported listing sort field");
        };
        Sort sort = Sort.by(Sort.Direction.valueOf(sortDirection), property).and(Sort.by("id"));
        return PageResponse.from(
                listings.search(
                        normalize(search),
                        normalize(category),
                        normalize(city),
                        sellerBusinessId,
                        minPrice,
                        maxPrice,
                        minDiscount,
                        LocalDate.now(),
                        ListingStatus.ACTIVE,
                        PageRequest.of(page, size, sort)
                ),
                this::toResponse
        );
    }

    @Transactional(readOnly = true)
    public PageResponse<SurplusListingResponse> mine(User user, int page, int size) {
        Business seller = requireSeller(business(user));
        return PageResponse.from(
                listings.findBySellerBusiness_Id(
                        seller.getId(),
                        PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "updatedAt").and(Sort.by("id")))
                ),
                this::toResponse
        );
    }

    @Transactional
    public SurplusListingResponse get(UUID id, User user) {
        SurplusListing listing = listings.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Listing not found"));
        Business viewer = business(user);
        if (listing.getSellerBusiness().getId().equals(viewer.getId())) {
            requireSeller(viewer);
            reconcileAvailability(listing);
            return toResponse(listing);
        }

        requireMarketplaceAccess(viewer, user);
        if (reconcileAvailability(listing) != ListingStatus.ACTIVE) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Listing not found");
        }
        return toResponse(listing);
    }

    @Transactional
    public SurplusListingResponse create(CreateListingRequest request, User user) {
        Business seller = requireSeller(user);
        InventoryItem item = inventoryForUpdate(request.inventoryItemId(), seller.getId());
        ensureSellableInventory(item);
        validatePrice(request.discountedPrice(), item.getUnitPrice());
        ensureQuantityWithinInventory(item, request.quantityAvailable());
        ensureAggregateWithinInventory(item, request.quantityAvailable(), null);

        SurplusListing listing = new SurplusListing();
        listing.setInventoryItem(item);
        listing.setSellerBusiness(seller);
        listing.setQuantityAvailable(request.quantityAvailable());
        applyPricing(listing, item.getUnitPrice(), request.discountedPrice());
        listing.setReason(request.reason());
        listing.setImageUrl(request.imageUrl());
        listing.setExpiryDate(item.getExpiryDate());
        listing.setStatus(ListingStatus.ACTIVE);
        return toResponse(listings.save(listing));
    }

    @Transactional
    public SurplusListingResponse update(UUID id, UpdateListingRequest request, User user) {
        Business seller = requireSeller(user);
        SurplusListing listing = ownedListing(id, seller.getId());
        InventoryItem item = inventoryForUpdate(listing.getInventoryItem().getId(), seller.getId());
        ListingStatus currentStatus = reconcileAvailability(listing);
        ensureEditable(currentStatus);
        ensureSellableInventory(item);
        validatePrice(request.discountedPrice(), item.getUnitPrice());
        ensureQuantityWithinInventory(item, request.quantityAvailable());
        if (currentStatus == ListingStatus.ACTIVE) {
            ensureAggregateWithinInventory(item, request.quantityAvailable(), id);
        }

        listing.setQuantityAvailable(request.quantityAvailable());
        applyPricing(listing, item.getUnitPrice(), request.discountedPrice());
        listing.setReason(request.reason());
        if (Boolean.TRUE.equals(request.removeImage())) {
            listing.setImageUrl(null);
        } else if (request.imageUrl() != null) {
            listing.setImageUrl(request.imageUrl());
        }
        listing.setExpiryDate(item.getExpiryDate());
        return toResponse(listing);
    }

    @Transactional
    public SurplusListingResponse changeStatus(UUID id, ListingStatusRequest request, User user) {
        Business seller = requireSeller(user);
        SurplusListing listing = ownedListing(id, seller.getId());
        InventoryItem item = inventoryForUpdate(listing.getInventoryItem().getId(), seller.getId());
        ListingStatus currentStatus = reconcileAvailability(listing);
        ListingStatus requestedStatus = ListingStatus.valueOf(request.status());

        if (requestedStatus == ListingStatus.PAUSED) {
            ensureEditable(currentStatus);
            listing.setStatus(ListingStatus.PAUSED);
            return toResponse(listing);
        }

        if (currentStatus == ListingStatus.ACTIVE) {
            return toResponse(listing);
        }
        ensureEditable(currentStatus);
        ensureSellableInventory(item);
        ensureQuantityWithinInventory(item, listing.getQuantityAvailable());
        ensureAggregateWithinInventory(item, listing.getQuantityAvailable(), id);
        listing.setStatus(ListingStatus.ACTIVE);
        return toResponse(listing);
    }

    @Transactional
    public void cancel(UUID id, User user) {
        Business seller = requireSeller(user);
        SurplusListing listing = ownedListing(id, seller.getId());
        inventoryForUpdate(listing.getInventoryItem().getId(), seller.getId());
        listing.setStatus(ListingStatus.CANCELLED);
    }

    private SurplusListing ownedListing(UUID id, UUID sellerBusinessId) {
        SurplusListing listing = listings.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Listing not found"));
        if (!listing.getSellerBusiness().getId().equals(sellerBusinessId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the listing's seller can manage it");
        }
        return listing;
    }

    private InventoryItem inventoryForUpdate(UUID inventoryItemId, UUID sellerBusinessId) {
        return inventory.findByIdAndBusinessIdForUpdate(inventoryItemId, sellerBusinessId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Inventory item not found"));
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

    private void requireMarketplaceAccess(Business business, User user) {
        if (!business.isCanBuy() && !business.isCanSell() && user.getRole() != UserRole.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Buyer or seller capability is required");
        }
    }

    private Business business(User user) {
        return businesses.findById(user.getBusiness().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Business not found"));
    }

    private void ensureSellableInventory(InventoryItem item) {
        if (item.getQuantity().signum() <= 0) {
            throw new ApiException(HttpStatus.CONFLICT, "Inventory has no available stock");
        }
        if (isExpired(item.getExpiryDate())) {
            throw new ApiException(HttpStatus.CONFLICT, "Expired inventory cannot be listed");
        }
        if (item.getUnitPrice().signum() <= 0) {
            throw new ApiException(HttpStatus.CONFLICT, "Inventory must have a positive unit price");
        }
    }

    private void validatePrice(BigDecimal discountedPrice, BigDecimal originalPrice) {
        if (discountedPrice.compareTo(originalPrice) > 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Discounted price cannot exceed original price");
        }
    }

    private void ensureQuantityWithinInventory(InventoryItem item, BigDecimal quantity) {
        if (quantity.signum() <= 0) {
            throw new ApiException(HttpStatus.CONFLICT, "Listing quantity must be greater than zero");
        }
        if (quantity.compareTo(item.getQuantity()) > 0) {
            throw new ApiException(HttpStatus.CONFLICT, "Listing quantity exceeds available inventory");
        }
    }

    private void ensureAggregateWithinInventory(InventoryItem item,
                                               BigDecimal requestedQuantity,
                                               UUID excludedListingId) {
        BigDecimal alreadyListed = listings.sumAvailableActiveQuantity(
                item.getId(), LocalDate.now(), ListingStatus.ACTIVE, excludedListingId
        );
        if (alreadyListed == null) {
            alreadyListed = BigDecimal.ZERO;
        }
        if (alreadyListed.add(requestedQuantity).compareTo(item.getQuantity()) > 0) {
            throw new ApiException(HttpStatus.CONFLICT, "Active listings exceed available inventory");
        }
    }

    private void ensureEditable(ListingStatus status) {
        if (status == ListingStatus.CANCELLED || status == ListingStatus.EXPIRED) {
            throw new ApiException(HttpStatus.CONFLICT, "Closed or expired listings cannot be changed");
        }
    }

    private ListingStatus reconcileAvailability(SurplusListing listing) {
        ListingStatus status = listing.getStatus();
        InventoryItem item = listing.getInventoryItem();
        if (status == ListingStatus.ACTIVE || status == ListingStatus.PAUSED) {
            if (isExpired(listing.getExpiryDate()) || isExpired(item.getExpiryDate())) {
                listing.setStatus(ListingStatus.EXPIRED);
            } else if (status == ListingStatus.ACTIVE && item.getQuantity().signum() <= 0) {
                listing.setStatus(ListingStatus.SOLD_OUT);
            }
        }
        return listing.getStatus();
    }

    private boolean isExpired(LocalDate expiryDate) {
        return expiryDate != null && expiryDate.isBefore(LocalDate.now());
    }

    private void applyPricing(SurplusListing listing, BigDecimal originalPrice, BigDecimal discountedPrice) {
        BigDecimal percentage = originalPrice.subtract(discountedPrice)
                .multiply(BigDecimal.valueOf(100))
                .divide(originalPrice, 2, RoundingMode.HALF_UP);
        listing.setOriginalPrice(originalPrice);
        listing.setDiscountedPrice(discountedPrice);
        listing.setDiscountPercentage(percentage);
    }

    private SurplusListingResponse toResponse(SurplusListing listing) {
        InventoryItem item = listing.getInventoryItem();
        Business seller = listing.getSellerBusiness();
        var product = item.getProduct();
        return new SurplusListingResponse(
                listing.getId(),
                item.getId(),
                seller.getId(),
                seller.getBusinessName(),
                seller.getCity(),
                seller.getState(),
                new ProductResponse(
                        product.getId(),
                        product.getName(),
                        product.getSku(),
                        product.getCategory(),
                        product.getDescription(),
                        product.getUnit(),
                        product.getImageUrl()
                ),
                listing.getQuantityAvailable(),
                listing.getOriginalPrice(),
                listing.getDiscountedPrice(),
                listing.getDiscountPercentage(),
                listing.getReason(),
                listing.getImageUrl(),
                listing.getExpiryDate(),
                listing.getStatus(),
                listing.getCreatedAt(),
                listing.getUpdatedAt()
        );
    }

    private String normalize(String value) {
        return value == null || value.isBlank() ? null : value.strip().toLowerCase(Locale.ROOT);
    }
}
