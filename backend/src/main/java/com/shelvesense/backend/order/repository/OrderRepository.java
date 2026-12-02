package com.shelvesense.backend.order.repository;

import com.shelvesense.backend.order.entity.CustomerOrder;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface OrderRepository extends JpaRepository<CustomerOrder, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select customerOrder from CustomerOrder customerOrder where customerOrder.id = :id")
    Optional<CustomerOrder> findByIdForUpdate(@Param("id") UUID id);

    @EntityGraph(attributePaths = {"buyerBusiness", "sellerBusiness"})
    @Query("""
            select customerOrder from CustomerOrder customerOrder
            where customerOrder.buyerBusiness.id = :businessId
               or customerOrder.sellerBusiness.id = :businessId
            """)
    Page<CustomerOrder> findVisibleToBusiness(@Param("businessId") UUID businessId, Pageable pageable);

    @EntityGraph(attributePaths = {"buyerBusiness", "sellerBusiness"})
    Page<CustomerOrder> findByBuyerBusinessId(UUID buyerBusinessId, Pageable pageable);

    @EntityGraph(attributePaths = {"buyerBusiness", "sellerBusiness"})
    Page<CustomerOrder> findBySellerBusinessId(UUID sellerBusinessId, Pageable pageable);
}
