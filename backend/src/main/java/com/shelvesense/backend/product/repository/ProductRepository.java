package com.shelvesense.backend.product.repository;

import com.shelvesense.backend.product.entity.Product;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface ProductRepository extends JpaRepository<Product, UUID> {
    boolean existsBySkuIgnoreCase(String sku);
    boolean existsBySkuIgnoreCaseAndIdNot(String sku, UUID id);
    Optional<Product> findBySkuIgnoreCase(String sku);

    @Query("""
            select product from Product product
            where (:query is null
                or lower(product.name) like lower(concat('%', :query, '%'))
                or lower(product.sku) like lower(concat('%', :query, '%')))
              and (:category is null or lower(product.category) = lower(:category))
            """)
    Page<Product> search(@Param("query") String query,
                         @Param("category") String category,
                         Pageable pageable);
}
