package com.shelvesense.backend.inventory.service;

import com.shelvesense.backend.business.entity.Business;
import com.shelvesense.backend.common.dto.PageResponse;
import com.shelvesense.backend.common.exception.ApiException;
import com.shelvesense.backend.inventory.dto.InventoryRequest;
import com.shelvesense.backend.inventory.dto.InventoryResponse;
import com.shelvesense.backend.inventory.entity.InventoryItem;
import com.shelvesense.backend.inventory.repository.InventoryRepository;
import com.shelvesense.backend.listing.entity.ListingStatus;
import com.shelvesense.backend.listing.repository.SurplusListingRepository;
import com.shelvesense.backend.product.entity.Product;
import com.shelvesense.backend.product.service.ProductService;
import com.shelvesense.backend.user.entity.User;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Service
public class InventoryService {
    private final InventoryRepository inventory;
    private final ProductService products;
    private final SurplusListingRepository listings;

    public InventoryService(InventoryRepository inventory,
                            ProductService products,
                            SurplusListingRepository listings) {
        this.inventory = inventory;
        this.products = products;
        this.listings = listings;
    }

    @Transactional(readOnly = true)
    public PageResponse<InventoryResponse> list(User user, int page, int size, String sort) {
        Business business = products.requireSeller(user);
        return PageResponse.from(
                inventory.findByBusinessId(business.getId(), PageRequest.of(page, size, Sort.by(sort))),
                this::toResponse
        );
    }

    @Transactional(readOnly = true)
    public InventoryResponse get(UUID id, User user) {
        return toResponse(ownedItem(id, user));
    }

    @Transactional
    public InventoryResponse create(InventoryRequest request, User user) {
        Business business = products.requireSeller(user);
        Product product = products.findOwnedProduct(request.productId(), business);
        if (inventory.existsByBusinessIdAndProductIdAndBatchNumberIgnoreCase(
                business.getId(), product.getId(), request.batchNumber().strip())) {
            throw new ApiException(HttpStatus.CONFLICT, "This product batch is already in inventory");
        }

        InventoryItem item = new InventoryItem();
        item.setBusiness(business);
        item.setProduct(product);
        apply(item, request);
        return toResponse(inventory.save(item));
    }

    @Transactional
    public InventoryResponse update(UUID id, InventoryRequest request, User user) {
        InventoryItem item = ownedItemForUpdate(id, user);
        Product product = products.findOwnedProduct(request.productId(), item.getBusiness());
        if (listings.existsByInventoryItemId(id) && !item.getProduct().getId().equals(product.getId())) {
            throw new ApiException(HttpStatus.CONFLICT, "Inventory product cannot change while listings reference it");
        }
        BigDecimal activeListingQuantity = listings.sumAvailableActiveQuantity(
                id, LocalDate.now(), ListingStatus.ACTIVE, null
        );
        if (activeListingQuantity != null && request.quantity().compareTo(activeListingQuantity) < 0) {
            throw new ApiException(HttpStatus.CONFLICT, "Inventory quantity cannot be lower than active listing quantities");
        }
        if (inventory.existsByBusinessIdAndProductIdAndBatchNumberIgnoreCaseAndIdNot(
                item.getBusiness().getId(), product.getId(), request.batchNumber().strip(), id)) {
            throw new ApiException(HttpStatus.CONFLICT, "This product batch is already in inventory");
        }

        item.setProduct(product);
        apply(item, request);
        return toResponse(item);
    }

    @Transactional
    public void delete(UUID id, User user) {
        InventoryItem item = ownedItemForUpdate(id, user);
        if (listings.existsByInventoryItemId(id)) {
            throw new ApiException(HttpStatus.CONFLICT, "Inventory cannot be deleted while listings reference it");
        }
        inventory.delete(item);
    }

    private InventoryItem ownedItem(UUID id, User user) {
        Business business = products.requireSeller(user);
        return inventory.findByIdAndBusinessId(id, business.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Inventory item not found"));
    }

    private InventoryItem ownedItemForUpdate(UUID id, User user) {
        Business business = products.requireSeller(user);
        return inventory.findByIdAndBusinessIdForUpdate(id, business.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Inventory item not found"));
    }

    private void apply(InventoryItem item, InventoryRequest request) {
        item.setQuantity(request.quantity());
        item.setUnitPrice(request.unitPrice());
        item.setBatchNumber(request.batchNumber());
        item.setExpiryDate(request.expiryDate());
    }

    private InventoryResponse toResponse(InventoryItem item) {
        return new InventoryResponse(
                item.getId(),
                products.toResponse(item.getProduct()),
                item.getQuantity(),
                item.getUnitPrice(),
                item.getBatchNumber(),
                item.getExpiryDate(),
                item.getStatus()
        );
    }
}
