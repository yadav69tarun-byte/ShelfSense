package com.shelvesense.backend.inventory.service;

import com.shelvesense.backend.business.entity.Business;
import com.shelvesense.backend.common.dto.PageResponse;
import com.shelvesense.backend.common.exception.ApiException;
import com.shelvesense.backend.inventory.dto.InventoryRequest;
import com.shelvesense.backend.inventory.dto.InventoryResponse;
import com.shelvesense.backend.inventory.entity.InventoryItem;
import com.shelvesense.backend.inventory.repository.InventoryRepository;
import com.shelvesense.backend.product.entity.Product;
import com.shelvesense.backend.product.service.ProductService;
import com.shelvesense.backend.user.entity.User;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class InventoryService {
    private final InventoryRepository inventory;
    private final ProductService products;

    public InventoryService(InventoryRepository inventory, ProductService products) {
        this.inventory = inventory;
        this.products = products;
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
        Product product = products.resolveForInventory(request.product(), user);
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
        InventoryItem item = ownedItem(id, user);
        Product product = products.resolveForInventory(request.product(), user);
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
        inventory.delete(ownedItem(id, user));
    }

    private InventoryItem ownedItem(UUID id, User user) {
        Business business = products.requireSeller(user);
        return inventory.findByIdAndBusinessId(id, business.getId())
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
