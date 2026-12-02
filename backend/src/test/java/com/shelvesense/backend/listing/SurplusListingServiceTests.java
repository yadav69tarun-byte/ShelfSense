package com.shelvesense.backend.listing;

import com.shelvesense.backend.business.entity.Business;
import com.shelvesense.backend.business.repository.BusinessRepository;
import com.shelvesense.backend.common.exception.ApiException;
import com.shelvesense.backend.inventory.entity.InventoryItem;
import com.shelvesense.backend.inventory.repository.InventoryRepository;
import com.shelvesense.backend.listing.dto.CreateListingRequest;
import com.shelvesense.backend.listing.entity.ListingStatus;
import com.shelvesense.backend.listing.entity.SurplusListing;
import com.shelvesense.backend.listing.repository.SurplusListingRepository;
import com.shelvesense.backend.listing.service.SurplusListingService;
import com.shelvesense.backend.product.entity.Product;
import com.shelvesense.backend.user.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SurplusListingServiceTests {
    private final UUID businessId = UUID.randomUUID();
    private final UUID inventoryId = UUID.randomUUID();

    @Mock
    private BusinessRepository businesses;

    @Mock
    private InventoryRepository inventory;

    @Mock
    private SurplusListingRepository listings;

    @Mock
    private User user;

    @Mock
    private Business business;

    @Mock
    private InventoryItem inventoryItem;

    @Mock
    private Product product;

    @InjectMocks
    private SurplusListingService service;

    @BeforeEach
    void setUp() {
        when(user.getBusiness()).thenReturn(business);
        when(business.getId()).thenReturn(businessId);
        when(businesses.findById(businessId)).thenReturn(Optional.of(business));
    }

    private void stubSellableInventory() {
        when(business.isCanSell()).thenReturn(true);
        when(inventory.findByIdAndBusinessIdForUpdate(inventoryId, businessId))
                .thenReturn(Optional.of(inventoryItem));
        when(inventoryItem.getId()).thenReturn(inventoryId);
        when(inventoryItem.getQuantity()).thenReturn(new BigDecimal("100.000"));
        when(inventoryItem.getUnitPrice()).thenReturn(new BigDecimal("100.00"));
        when(inventoryItem.getExpiryDate()).thenReturn(LocalDate.now().plusDays(30));
    }

    private void stubListingResponse() {
        when(business.getBusinessName()).thenReturn("Seller");
        when(business.getCity()).thenReturn("Thane");
        when(business.getState()).thenReturn("Maharashtra");
        when(inventoryItem.getProduct()).thenReturn(product);
        when(product.getId()).thenReturn(UUID.randomUUID());
        when(product.getName()).thenReturn("Rice");
        when(product.getSku()).thenReturn("RICE-001");
        when(product.getCategory()).thenReturn("Grocery");
        when(product.getUnit()).thenReturn("KG");
        when(listings.save(any(SurplusListing.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void calculatesDiscountFromInventoryPriceWithoutChangingStock() {
        stubSellableInventory();
        stubListingResponse();
        when(listings.sumAvailableActiveQuantity(inventoryId, LocalDate.now(), ListingStatus.ACTIVE, null))
                .thenReturn(BigDecimal.ZERO);
        var response = service.create(
                new CreateListingRequest(inventoryId, new BigDecimal("25"), new BigDecimal("80.00"), "EXCESS_STOCK", null),
                user
        );

        assertThat(response.originalPrice()).isEqualByComparingTo("100.00");
        assertThat(response.discountedPrice()).isEqualByComparingTo("80.00");
        assertThat(response.discountPercentage()).isEqualByComparingTo("20.00");
        assertThat(response.status()).isEqualTo(ListingStatus.ACTIVE);
        verify(inventoryItem, never()).setQuantity(any());
    }

    @Test
    void rejectsAggregateActiveQuantityAboveInventory() {
        stubSellableInventory();
        when(listings.sumAvailableActiveQuantity(inventoryId, LocalDate.now(),
                ListingStatus.ACTIVE, null))
                .thenReturn(new BigDecimal("80.000"));

        assertThatThrownBy(() -> service.create(
                new CreateListingRequest(inventoryId, new BigDecimal("20.001"), new BigDecimal("80.00"), "EXCESS_STOCK", null),
                user
        ))
                .isInstanceOf(ApiException.class)
                .satisfies(error -> assertThat(((ApiException) error).getStatus()).isEqualTo(HttpStatus.CONFLICT));
        verify(listings, never()).save(any(SurplusListing.class));
    }

    @Test
    void rejectsListingWhenBusinessCannotSell() {
        when(business.isCanSell()).thenReturn(false);

        assertThatThrownBy(() -> service.create(
                new CreateListingRequest(inventoryId, new BigDecimal("10"), new BigDecimal("80.00"), "EXCESS_STOCK", null),
                user
        ))
                .isInstanceOf(ApiException.class)
                .satisfies(error -> assertThat(((ApiException) error).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
        verify(inventory, never()).findByIdAndBusinessIdForUpdate(any(), any());
    }
}
