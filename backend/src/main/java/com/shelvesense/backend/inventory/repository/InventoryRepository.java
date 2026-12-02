package com.shelvesense.backend.inventory.repository;

import com.shelvesense.backend.inventory.entity.InventoryItem;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface InventoryRepository extends JpaRepository<InventoryItem, UUID> {
    Page<InventoryItem> findByBusinessId(UUID businessId, Pageable pageable);
    Optional<InventoryItem> findByIdAndBusinessId(UUID id, UUID businessId);
    boolean existsByBusinessIdAndProductIdAndBatchNumberIgnoreCase(UUID businessId, UUID productId, String batchNumber);
    boolean existsByBusinessIdAndProductIdAndBatchNumberIgnoreCaseAndIdNot(
            UUID businessId, UUID productId, String batchNumber, UUID id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            select item from InventoryItem item
            where item.id = :id and item.business.id = :businessId
            """)
    Optional<InventoryItem> findByIdAndBusinessIdForUpdate(@Param("id") UUID id,
                                                            @Param("businessId") UUID businessId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select item from InventoryItem item where item.id in :ids order by item.id")
    List<InventoryItem> findAllByIdInForUpdate(@Param("ids") Collection<UUID> ids);
}
