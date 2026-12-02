package com.shelvesense.backend.inventory.repository;

import com.shelvesense.backend.inventory.entity.InventoryItem;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface InventoryRepository extends JpaRepository<InventoryItem, UUID> {
    Page<InventoryItem> findByBusinessId(UUID businessId, Pageable pageable);
    Optional<InventoryItem> findByIdAndBusinessId(UUID id, UUID businessId);
    boolean existsByBusinessIdAndProductIdAndBatchNumberIgnoreCase(UUID businessId, UUID productId, String batchNumber);
    boolean existsByBusinessIdAndProductIdAndBatchNumberIgnoreCaseAndIdNot(
            UUID businessId, UUID productId, String batchNumber, UUID id);
}
