package com.shelvesense.backend.listing;

import com.shelvesense.backend.business.entity.Business;
import com.shelvesense.backend.inventory.entity.InventoryItem;
import com.shelvesense.backend.listing.entity.ListingStatus;
import com.shelvesense.backend.listing.entity.SurplusListing;
import com.shelvesense.backend.listing.repository.SurplusListingRepository;
import com.shelvesense.backend.product.entity.Product;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.test.context.ActiveProfiles;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
@Testcontainers(disabledWithoutDocker = true)
class SurplusListingRepositoryTests {
    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private SurplusListingRepository listings;

    private UUID sellerBusinessId;
    private InventoryItem inventoryItem;

    @BeforeEach
    void setUp() {
        Business business = new Business();
        business.setBusinessName("Seller");
        business.setBusinessType("RETAILER");
        business.setEmail("seller-" + UUID.randomUUID() + "@example.com");
        business.setPhone("9876543210");
        business.setAddress("1 Market Road");
        business.setCity("Thane");
        business.setState("Maharashtra");
        business.setPincode("400601");
        business.setCanBuy(true);
        business.setCanSell(true);
        entityManager.persist(business);
        entityManager.flush();
        sellerBusinessId = business.getId();

        Product product = new Product();
        product.setName("Organic Rice");
        product.setSku("RICE-" + UUID.randomUUID());
        product.setCategory("Grocery");
        product.setUnit("KG");
        product.setCreatedByBusiness(business);
        entityManager.persist(product);

        inventoryItem = new InventoryItem();
        inventoryItem.setBusiness(business);
        inventoryItem.setProduct(product);
        inventoryItem.setQuantity(new BigDecimal("100"));
        inventoryItem.setUnitPrice(new BigDecimal("100.00"));
        inventoryItem.setBatchNumber("BATCH-" + UUID.randomUUID());
        inventoryItem.setExpiryDate(LocalDate.now().plusDays(90));
        entityManager.persist(inventoryItem);
        entityManager.flush();
    }

    @Test
    void filtersPagesAndAggregatesOnlyActiveUnexpiredListings() {
        createListing("40", "80.00", ListingStatus.ACTIVE, LocalDate.now().plusDays(30));
        createListing("20", "90.00", ListingStatus.ACTIVE, LocalDate.now().plusDays(30));
        createListing("10", "95.00", ListingStatus.PAUSED, LocalDate.now().plusDays(30));
        createListing("5", "70.00", ListingStatus.ACTIVE, LocalDate.now().minusDays(1));
        entityManager.flush();
        entityManager.clear();

        BigDecimal activeQuantity = listings.sumAvailableActiveQuantity(
                inventoryItem.getId(), LocalDate.now(), ListingStatus.ACTIVE, null
        );
        assertThat(activeQuantity).isEqualByComparingTo("60.000");

        Page<SurplusListing> page = listings.search(
                "rice",
                "grocery",
                "thane",
                sellerBusinessId,
                new BigDecimal("70.00"),
                new BigDecimal("85.00"),
                new BigDecimal("15.00"),
                LocalDate.now(),
                ListingStatus.ACTIVE,
                PageRequest.of(0, 1, Sort.by(Sort.Direction.DESC, "discountPercentage"))
        );

        assertThat(page.getTotalElements()).isEqualTo(1);
        assertThat(page.getTotalPages()).isEqualTo(1);
        assertThat(page.getContent()).hasSize(1);
        assertThat(page.getContent().getFirst().getQuantityAvailable()).isEqualByComparingTo("40.000");
        assertThat(page.getContent().getFirst().getDiscountPercentage()).isEqualByComparingTo("20.00");
    }

    private void createListing(String quantity,
                              String discountedPrice,
                              ListingStatus status,
                              LocalDate expiryDate) {
        BigDecimal originalPrice = new BigDecimal("100.00");
        BigDecimal discounted = new BigDecimal(discountedPrice);
        SurplusListing listing = new SurplusListing();
        listing.setInventoryItem(inventoryItem);
        listing.setSellerBusiness(inventoryItem.getBusiness());
        listing.setQuantityAvailable(new BigDecimal(quantity));
        listing.setOriginalPrice(originalPrice);
        listing.setDiscountedPrice(discounted);
        listing.setDiscountPercentage(
                originalPrice.subtract(discounted).multiply(BigDecimal.valueOf(100))
                        .divide(originalPrice, 2, java.math.RoundingMode.HALF_UP)
        );
        listing.setReason("EXCESS_STOCK");
        listing.setExpiryDate(expiryDate);
        listing.setStatus(status);
        entityManager.persist(listing);
    }
}
