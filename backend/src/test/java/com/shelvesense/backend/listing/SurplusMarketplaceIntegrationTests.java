package com.shelvesense.backend.listing;

import com.shelvesense.backend.inventory.entity.InventoryItem;
import com.shelvesense.backend.inventory.repository.InventoryRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers(disabledWithoutDocker = true)
class SurplusMarketplaceIntegrationTests {
    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private InventoryRepository inventoryRepository;

    @Test
    void listingLifecycleAuthorizationAvailabilityAndMarketplaceFilters() throws Exception {
        String suffix = Long.toUnsignedString(System.nanoTime());
        Identity seller = register("seller-" + suffix + "@example.com", "Seller Business", false, true);
        Identity buyer = register("buyer-" + suffix + "@example.com", "Buyer Business", true, false);
        Identity inactive = register("inactive-" + suffix + "@example.com", "Inactive Business", false, false);
        Identity otherSeller = register(
                "other-seller-" + suffix + "@example.com", "Other Seller Business", true, true);
        String sku = "GRAI-0001";
        String productBody = productJson("Organic Rice", "Grains");

        mockMvc.perform(get("/api/listings"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/listings").header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/listings").header("Authorization", bearer(inactive.accessToken())))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/listings")
                        .header("Authorization", bearer(buyer.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(listingJson("00000000-0000-0000-0000-000000000001", "1", "80.00")))
                .andExpect(status().isForbidden());

        MvcResult product = mockMvc.perform(post("/products")
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(productBody))
                .andExpect(status().isCreated())
                .andReturn();
        String productId = jsonValue(product, "id");

        MvcResult inventory = mockMvc.perform(post("/inventory")
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(inventoryJson(productId, "100", "100.00", "MARKET-BATCH")))
                .andExpect(status().isCreated())
                .andReturn();
        String inventoryId = jsonValue(inventory, "id");
        String firstExpiry = inventoryExpiryDate();

        mockMvc.perform(post("/api/listings")
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(listingJson("00000000-0000-0000-0000-000000000001", "1", "80.00")))
                .andExpect(status().isNotFound());

        MvcResult otherProduct = mockMvc.perform(post("/products")
                        .header("Authorization", bearer(otherSeller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(productJson("Other Seller Rice", "Grains")))
                .andExpect(status().isCreated())
                .andReturn();
        MvcResult otherInventory = mockMvc.perform(post("/inventory")
                        .header("Authorization", bearer(otherSeller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(inventoryJson(jsonValue(otherProduct, "id"), "10", "100.00", "OTHER-BATCH")))
                .andExpect(status().isCreated())
                .andReturn();
        mockMvc.perform(post("/api/listings")
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(listingJson(jsonValue(otherInventory, "id"), "1", "80.00")))
                .andExpect(status().isNotFound());

        MvcResult first = mockMvc.perform(post("/api/listings")
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(listingJson(inventoryId, "60", "80.00")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"))
                .andExpect(jsonPath("$.data.originalPrice").value(100.00))
                .andExpect(jsonPath("$.data.discountPercentage").value(20.00))
                .andExpect(jsonPath("$.data.product.id").value(productId))
                .andExpect(jsonPath("$.data.expiryDate").value(firstExpiry))
                .andReturn();
        String firstId = jsonValue(first, "id");

        MvcResult second = mockMvc.perform(post("/api/listings")
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(listingJson(inventoryId, "40", "90.00")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.discountPercentage").value(10.00))
                .andReturn();
        String secondId = jsonValue(second, "id");

        mockMvc.perform(post("/api/listings")
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(listingJson(inventoryId, "0.001", "80.00")))
                .andExpect(status().isConflict());
        mockMvc.perform(get("/inventory/" + inventoryId)
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.quantity").value(100));

        mockMvc.perform(get("/api/listings")
                        .header("Authorization", bearer(buyer.accessToken()))
                        .param("search", "rice")
                        .param("category", "grains")
                        .param("city", "thane")
                        .param("businessId", seller.businessId())
                        .param("minPrice", "70")
                        .param("maxPrice", "85")
                        .param("minDiscount", "15"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(firstId));
        mockMvc.perform(get("/api/listings")
                        .header("Authorization", bearer(seller.accessToken()))
                        .param("businessId", seller.businessId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(2));

        mockMvc.perform(get("/api/listings")
                        .header("Authorization", bearer(buyer.accessToken()))
                        .param("search", sku)
                        .param("sortBy", "price")
                        .param("sortDirection", "ASC")
                        .param("page", "0")
                        .param("size", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(2))
                .andExpect(jsonPath("$.data.totalPages").value(2))
                .andExpect(jsonPath("$.data.content[0].id").value(firstId));

        mockMvc.perform(get("/api/listings/" + firstId)
                        .header("Authorization", bearer(buyer.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));
        mockMvc.perform(put("/api/listings/" + firstId)
                        .header("Authorization", bearer(buyer.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateListingJson("50", "70.00")))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/listings/" + firstId)
                        .header("Authorization", bearer(otherSeller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateListingJson("50", "70.00")))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/listings/" + secondId + "/status")
                        .header("Authorization", bearer(buyer.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"PAUSED\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/listings/" + firstId)
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateListingJson("61", "70.00")))
                .andExpect(status().isConflict());
        mockMvc.perform(put("/api/listings/" + firstId)
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateListingJson("50", "70.00")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.discountPercentage").value(30.00));

        mockMvc.perform(patch("/api/listings/" + secondId + "/status")
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"PAUSED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PAUSED"));
        mockMvc.perform(get("/api/listings")
                        .header("Authorization", bearer(buyer.accessToken()))
                        .param("businessId", seller.businessId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1));

        mockMvc.perform(patch("/api/listings/" + secondId + "/status")
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"ACTIVE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));
        mockMvc.perform(patch("/api/listings/" + secondId + "/status")
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"PAUSED\"}"))
                .andExpect(status().isOk());

        MvcResult third = mockMvc.perform(post("/api/listings")
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(listingJson(inventoryId, "50", "85.00")))
                .andExpect(status().isCreated())
                .andReturn();
        String thirdId = jsonValue(third, "id");
        MvcResult stockOut = mockMvc.perform(post("/inventory")
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(inventoryJson(productId, "10", "100.00", "MARKET-BATCH-EMPTY")))
                .andExpect(status().isCreated())
                .andReturn();
        String stockOutInventoryId = jsonValue(stockOut, "id");
        MvcResult stockOutListing = mockMvc.perform(post("/api/listings")
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(listingJson(stockOutInventoryId, "10", "90.00")))
                .andExpect(status().isCreated())
                .andReturn();
        String stockOutListingId = jsonValue(stockOutListing, "id");
        InventoryItem unavailableInventory = inventoryRepository.findById(
                java.util.UUID.fromString(stockOutInventoryId)
        ).orElseThrow();
        unavailableInventory.setQuantity(BigDecimal.ZERO);
        inventoryRepository.saveAndFlush(unavailableInventory);
        mockMvc.perform(get("/api/listings/" + stockOutListingId)
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("SOLD_OUT"));
        mockMvc.perform(get("/api/listings/" + stockOutListingId)
                        .header("Authorization", bearer(buyer.accessToken())))
                .andExpect(status().isNotFound());

        mockMvc.perform(patch("/api/listings/" + secondId + "/status")
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"ACTIVE\"}"))
                .andExpect(status().isConflict());

        mockMvc.perform(put("/inventory/" + inventoryId)
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(inventoryJson(productId, "99", "100.00", "MARKET-BATCH")))
                .andExpect(status().isConflict());
        mockMvc.perform(delete("/api/listings/" + secondId)
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/listings/" + secondId)
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CANCELLED"));
        mockMvc.perform(get("/api/listings/" + secondId)
                        .header("Authorization", bearer(buyer.accessToken())))
                .andExpect(status().isNotFound());
        mockMvc.perform(put("/api/listings/" + secondId)
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateListingJson("10", "70.00")))
                .andExpect(status().isConflict());

        InventoryItem expiringInventory = inventoryRepository.findById(java.util.UUID.fromString(inventoryId))
                .orElseThrow();
        expiringInventory.setExpiryDate(LocalDate.now().minusDays(1));
        inventoryRepository.saveAndFlush(expiringInventory);

        mockMvc.perform(get("/api/listings")
                        .header("Authorization", bearer(buyer.accessToken()))
                        .param("search", sku))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(0));
        mockMvc.perform(get("/api/listings/" + firstId)
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("EXPIRED"));
        mockMvc.perform(get("/api/listings/" + thirdId)
                        .header("Authorization", bearer(buyer.accessToken())))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/listings")
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(listingJson(inventoryId, "1", "80.00")))
                .andExpect(status().isConflict());
        mockMvc.perform(delete("/inventory/" + inventoryId)
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isConflict());
    }

    private Identity register(String email, String businessName, boolean canBuy, boolean canSell) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registrationJson(email, businessName, canBuy, canSell)))
                .andExpect(status().isCreated())
                .andReturn();
        return new Identity(jsonValue(result, "accessToken"), jsonValue(result, "businessId"));
    }

    private String registrationJson(String email, String businessName, boolean canBuy, boolean canSell) {
        String businessEmail = "business-" + email;
        return "{\"fullName\":\"Marketplace Test\",\"email\":\"" + email
                + "\",\"password\":\"StrongPassword123\",\"phone\":\"9876543210\",\"business\":{"
                + "\"businessName\":\"" + businessName + "\",\"businessType\":\"RETAILER\","
                + "\"email\":\"" + businessEmail + "\",\"phone\":\"9876543210\","
                + "\"address\":\"1 Market Road\",\"city\":\"Thane\",\"state\":\"Maharashtra\","
                + "\"pincode\":\"400601\",\"canBuy\":" + canBuy + ",\"canSell\":" + canSell + "}}";
    }

    private String productJson(String name, String category) {
        return "{\"name\":\"" + name + "\",\"category\":\"" + category
                + "\",\"description\":\"Marketplace test\",\"unit\":\"KG\"}";
    }

    private String inventoryJson(String productId, String quantity, String unitPrice, String batchNumber) {
        return "{\"productId\":\"" + productId + "\",\"quantity\":" + quantity + ",\"unitPrice\":" + unitPrice
                + ",\"batchNumber\":\"" + batchNumber + "\",\"expiryDate\":\"" + inventoryExpiryDate() + "\"}";
    }

    private String listingJson(String inventoryItemId, String quantity, String discountedPrice) {
        return "{\"inventoryItemId\":\"" + inventoryItemId + "\",\"quantityAvailable\":" + quantity
                + ",\"discountedPrice\":" + discountedPrice + ",\"reason\":\"EXCESS_STOCK\"}";
    }

    private String updateListingJson(String quantity, String discountedPrice) {
        return "{\"quantityAvailable\":" + quantity + ",\"discountedPrice\":" + discountedPrice
                + ",\"reason\":\"EXCESS_STOCK\"}";
    }

    private String inventoryExpiryDate() {
        return LocalDate.now().plusDays(180).toString();
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }

    private String jsonValue(MvcResult result, String field) throws Exception {
        String body = result.getResponse().getContentAsString();
        String value = body.replaceFirst("(?s).*?\"" + field + "\":\"([^\"]+)\".*", "$1");
        assertThat(value).isNotEqualTo(body);
        return value;
    }

    private record Identity(String accessToken, String businessId) {}
}
