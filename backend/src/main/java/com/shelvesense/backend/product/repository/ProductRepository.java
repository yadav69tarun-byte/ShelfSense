package com.shelvesense.backend.product.repository;

import com.shelvesense.backend.product.entity.Product;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProductRepository extends JpaRepository<Product, UUID>, JpaSpecificationExecutor<Product> {
    Optional<Product> findByIdAndCreatedByBusiness_Id(UUID id, UUID businessId);

    @Query("""
            select product.sku from Product product
            where product.createdByBusiness.id = :businessId
              and upper(product.sku) like concat(upper(:skuPrefix), '%')
            """)
    List<String> findSkusByBusinessAndPrefix(
            @Param("businessId") UUID businessId,
            @Param("skuPrefix") String skuPrefix
    );
}
