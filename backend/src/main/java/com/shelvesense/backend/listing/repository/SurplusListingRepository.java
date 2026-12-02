package com.shelvesense.backend.listing.repository;

import com.shelvesense.backend.listing.entity.ListingStatus;
import com.shelvesense.backend.listing.entity.SurplusListing;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface SurplusListingRepository extends JpaRepository<SurplusListing, UUID> {
    boolean existsByInventoryItemId(UUID inventoryItemId);

    @EntityGraph(attributePaths = {"inventoryItem", "inventoryItem.product", "sellerBusiness"})
    Page<SurplusListing> findBySellerBusiness_Id(UUID sellerBusinessId, Pageable pageable);

    @EntityGraph(attributePaths = {"inventoryItem", "inventoryItem.product", "sellerBusiness"})
    @Query("select listing from SurplusListing listing where listing.id in :ids")
    List<SurplusListing> findAllByIdInWithDetails(@Param("ids") Collection<UUID> ids);

    @Query("select listing.inventoryItem.id from SurplusListing listing where listing.id in :ids")
    List<UUID> findInventoryItemIdsByIdIn(@Param("ids") Collection<UUID> ids);

    @Query("""
            select listing from SurplusListing listing
            where listing.inventoryItem.id in :inventoryItemIds
              and listing.status = :status
            """)
    List<SurplusListing> findByInventoryItemIdsAndStatus(@Param("inventoryItemIds") Collection<UUID> inventoryItemIds,
                                                          @Param("status") ListingStatus status);

    @Query("""
            select coalesce(sum(listing.quantityAvailable), 0)
            from SurplusListing listing
            where listing.inventoryItem.id = :inventoryItemId
              and listing.status = :activeStatus
              and (listing.expiryDate is null or listing.expiryDate >= :today)
              and (listing.inventoryItem.expiryDate is null or listing.inventoryItem.expiryDate >= :today)
              and listing.inventoryItem.quantity > 0
              and (:excludedListingId is null or listing.id <> :excludedListingId)
            """)
    BigDecimal sumAvailableActiveQuantity(@Param("inventoryItemId") UUID inventoryItemId,
                                          @Param("today") LocalDate today,
                                          @Param("activeStatus") ListingStatus activeStatus,
                                          @Param("excludedListingId") UUID excludedListingId);

    @EntityGraph(attributePaths = {"inventoryItem", "inventoryItem.product", "sellerBusiness"})
    @Query(
            value = """
                    select listing from SurplusListing listing
                    join listing.inventoryItem inventory
                    join inventory.product product
                    join listing.sellerBusiness seller
                    where listing.status = :activeStatus
                      and listing.quantityAvailable > 0
                      and inventory.quantity > 0
                      and seller.canSell = true
                      and (listing.expiryDate is null or listing.expiryDate >= :today)
                      and (inventory.expiryDate is null or inventory.expiryDate >= :today)
                      and (:search is null
                           or lower(product.name) like concat('%', cast(:search as String), '%')
                           or lower(product.sku) like concat('%', cast(:search as String), '%'))
                      and (:category is null or lower(product.category) = cast(:category as String))
                      and (:city is null or lower(seller.city) = cast(:city as String))
                      and (:sellerBusinessId is null or seller.id = :sellerBusinessId)
                      and (:minPrice is null or listing.discountedPrice >= :minPrice)
                      and (:maxPrice is null or listing.discountedPrice <= :maxPrice)
                      and (:minDiscount is null or listing.discountPercentage >= :minDiscount)
                    """,
            countQuery = """
                    select count(listing) from SurplusListing listing
                    join listing.inventoryItem inventory
                    join inventory.product product
                    join listing.sellerBusiness seller
                    where listing.status = :activeStatus
                      and listing.quantityAvailable > 0
                      and inventory.quantity > 0
                      and seller.canSell = true
                      and (listing.expiryDate is null or listing.expiryDate >= :today)
                      and (inventory.expiryDate is null or inventory.expiryDate >= :today)
                      and (:search is null
                           or lower(product.name) like concat('%', cast(:search as String), '%')
                           or lower(product.sku) like concat('%', cast(:search as String), '%'))
                      and (:category is null or lower(product.category) = cast(:category as String))
                      and (:city is null or lower(seller.city) = cast(:city as String))
                      and (:sellerBusinessId is null or seller.id = :sellerBusinessId)
                      and (:minPrice is null or listing.discountedPrice >= :minPrice)
                      and (:maxPrice is null or listing.discountedPrice <= :maxPrice)
                      and (:minDiscount is null or listing.discountPercentage >= :minDiscount)
                    """
    )
    Page<SurplusListing> search(@Param("search") String search,
                                @Param("category") String category,
                                @Param("city") String city,
                                @Param("sellerBusinessId") UUID sellerBusinessId,
                                @Param("minPrice") BigDecimal minPrice,
                                @Param("maxPrice") BigDecimal maxPrice,
                                @Param("minDiscount") BigDecimal minDiscount,
                                @Param("today") LocalDate today,
                                @Param("activeStatus") ListingStatus activeStatus,
                                Pageable pageable);
}
