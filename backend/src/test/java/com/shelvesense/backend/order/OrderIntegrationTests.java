package com.shelvesense.backend.order;

import com.shelvesense.backend.inventory.entity.InventoryItem;
import com.shelvesense.backend.inventory.repository.InventoryRepository;
import com.shelvesense.backend.listing.entity.ListingStatus;
import com.shelvesense.backend.listing.entity.SurplusListing;
import com.shelvesense.backend.listing.repository.SurplusListingRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers(disabledWithoutDocker = true)
class OrderIntegrationTests {
    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private InventoryRepository inventoryRepository;

    @Autowired
    private SurplusListingRepository listingRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void lifecycleAuthorizationAndPendingOrdersDoNotChangeInventory() throws Exception {
        Identity seller = register("seller", "Order Seller", false, true);
        Identity buyer = register("buyer", "Order Buyer", true, false);
        Identity anotherBuyer = register("outsider", "Other Buyer", true, false);
        Identity anotherSeller = register("other-seller", "Other Seller", false, true);
        Listing fixture = listing(seller, "RICE", "Rice", "10", "10", "8.00");

        assertThat(jdbcTemplate.queryForObject(
                "select count(*) from flyway_schema_history where version = '5' and success", Integer.class
        )).isEqualTo(1);
        mockMvc.perform(get("/api/orders"))
                .andExpect(status().isUnauthorized());
        MvcResult pendingResult = mockMvc.perform(post("/api/orders")
                        .header("Authorization", bearer(buyer.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderJson(fixture.listingId(), "4")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andExpect(jsonPath("$.data.sellerBusinessId").value(seller.businessId()))
                .andExpect(jsonPath("$.data.totalAmount").value(32.00))
                .andExpect(jsonPath("$.data.items[0].productName").value("Rice"))
                .andExpect(jsonPath("$.data.history[0].fromStatus").doesNotExist())
                .andExpect(jsonPath("$.data.history[0].toStatus").value("PENDING"))
                .andReturn();
        String pendingOrderId = jsonValue(pendingResult, "id");
        MvcResult secondPendingResult = placeOrder(buyer, fixture.listingId(), "8", 201);
        String secondPendingOrderId = jsonValue(secondPendingResult, "id");
        assertStock(fixture.inventoryId(), "10");
        assertListing(fixture.listingId(), "10", ListingStatus.ACTIVE);

        mockMvc.perform(put("/api/listings/" + fixture.listingId())
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"quantityAvailable\":10,\"discountedPrice\":7.00,\"reason\":\"EXCESS_STOCK\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/orders/" + pendingOrderId)
                        .header("Authorization", bearer(buyer.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalAmount").value(32.00))
                .andExpect(jsonPath("$.data.items[0].unitPrice").value(8.00));

        mockMvc.perform(get("/api/orders")
                        .header("Authorization", bearer(buyer.accessToken()))
                        .param("view", "BUYER").param("size", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(2))
                .andExpect(jsonPath("$.data.totalPages").value(2));
        mockMvc.perform(get("/api/orders")
                        .header("Authorization", bearer(seller.accessToken()))
                        .param("view", "SELLER"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(2));
        mockMvc.perform(get("/api/orders").header("Authorization", bearer(buyer.accessToken()))
                        .param("view", "SELLER"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/orders").header("Authorization", bearer(buyer.accessToken()))
                        .param("view", "INVALID"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/orders").header("Authorization", bearer(seller.accessToken()))
                        .param("view", "BUYER"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/orders/" + pendingOrderId)
                        .header("Authorization", bearer(anotherBuyer.accessToken())))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/orders/" + pendingOrderId + "/cancel")
                        .header("Authorization", bearer(anotherBuyer.accessToken())))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/orders/" + pendingOrderId)
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/orders/" + pendingOrderId + "/accept")
                        .header("Authorization", bearer(anotherSeller.accessToken())))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/orders/" + pendingOrderId + "/accept")
                        .header("Authorization", bearer(buyer.accessToken())))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/orders/" + pendingOrderId + "/reject")
                        .header("Authorization", bearer(anotherSeller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"not my order\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/orders/" + pendingOrderId + "/reject")
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Stock unavailable\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REJECTED"))
                .andExpect(jsonPath("$.data.history[1].note").value("Stock unavailable"));
        assertStock(fixture.inventoryId(), "10");
        mockMvc.perform(post("/api/orders/" + pendingOrderId + "/cancel")
                        .header("Authorization", bearer(buyer.accessToken())))
                .andExpect(status().isConflict());
        mockMvc.perform(post("/api/orders/" + secondPendingOrderId + "/cancel")
                        .header("Authorization", bearer(buyer.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CANCELLED"));
        assertStock(fixture.inventoryId(), "10");

        MvcResult acceptedOrder = placeOrder(buyer, fixture.listingId(), "3", 201);
        String acceptedOrderId = jsonValue(acceptedOrder, "id");
        mockMvc.perform(get("/api/orders/" + acceptedOrderId)
                        .header("Authorization", bearer(buyer.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalAmount").value(21.00));
        assertStock(fixture.inventoryId(), "10");
        mockMvc.perform(post("/api/orders/" + acceptedOrderId + "/accept")
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACCEPTED"))
                .andExpect(jsonPath("$.data.history[1].toStatus").value("ACCEPTED"));
        assertStock(fixture.inventoryId(), "7");
        assertStockStatus(fixture.inventoryId(), "LOW_STOCK");
        assertListing(fixture.listingId(), "7", ListingStatus.ACTIVE);
        mockMvc.perform(post("/api/orders/" + acceptedOrderId + "/accept")
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isConflict());
        mockMvc.perform(post("/api/orders/" + acceptedOrderId + "/cancel")
                        .header("Authorization", bearer(buyer.accessToken())))
                .andExpect(status().isConflict());
        mockMvc.perform(post("/api/orders/" + acceptedOrderId + "/complete")
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("COMPLETED"));
        mockMvc.perform(post("/api/orders/" + acceptedOrderId + "/complete")
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isConflict());

        MvcResult cancelled = placeOrder(buyer, fixture.listingId(), "1", 201);
        String cancelledId = jsonValue(cancelled, "id");
        mockMvc.perform(post("/api/orders/" + cancelledId + "/cancel")
                        .header("Authorization", bearer(buyer.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CANCELLED"));
        assertStock(fixture.inventoryId(), "7");
    }

    @Test
    void rejectsMixedSellersDuplicateLinesAndUnavailableQuantities() throws Exception {
        Identity sellerOne = register("seller-one", "Seller One", false, true);
        Identity sellerTwo = register("seller-two", "Seller Two", false, true);
        Identity buyer = register("mixed-buyer", "Mixed Buyer", true, false);
        Listing one = listing(sellerOne, "MIXED-A", "Product A", "12", "8", "5.00");
        Listing two = listing(sellerTwo, "MIXED-B", "Product B", "12", "8", "7.00");
        Listing tinyPrice = listing(sellerOne, "TINY-PRICE", "Tiny Price", "10", "10", "0.01");

        mockMvc.perform(post("/api/orders")
                        .header("Authorization", bearer(buyer.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"listingId\":\"" + one.listingId()
                                + "\",\"quantity\":1},{\"listingId\":\"" + two.listingId()
                                + "\",\"quantity\":1}]}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/orders")
                        .header("Authorization", bearer(buyer.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"listingId\":\"" + one.listingId()
                                + "\",\"quantity\":1},{\"listingId\":\"" + one.listingId()
                                + "\",\"quantity\":1}]}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/orders")
                        .header("Authorization", bearer(buyer.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderJson(one.listingId(), "9")))
                .andExpect(status().isConflict());
        mockMvc.perform(post("/api/orders")
                        .header("Authorization", bearer(buyer.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderJson(one.listingId(), "0")))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/orders")
                        .header("Authorization", bearer(buyer.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderJson(tinyPrice.listingId(), "0.001")))
                .andExpect(status().isBadRequest());
        assertStock(one.inventoryId(), "12");
        assertStock(two.inventoryId(), "12");
        assertStock(tinyPrice.inventoryId(), "10");
    }

    @Test
    void insufficientInventoryRollsBackAcceptanceWithoutPartialDeductions() throws Exception {
        Identity seller = register("rollback-seller", "Rollback Seller", false, true);
        Identity buyer = register("rollback-buyer", "Rollback Buyer", true, false);
        Listing first = listing(seller, "ROLLBACK-A", "Rollback Product A", "10", "8", "4.00");
        Listing second = listing(seller, "ROLLBACK-B", "Rollback Product B", "10", "8", "6.00");
        MvcResult placed = mockMvc.perform(post("/api/orders")
                        .header("Authorization", bearer(buyer.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"listingId\":\"" + first.listingId()
                                + "\",\"quantity\":6},{\"listingId\":\"" + second.listingId()
                                + "\",\"quantity\":6}]}"))
                .andExpect(status().isCreated())
                .andReturn();
        String orderId = jsonValue(placed, "id");

        InventoryItem reducedStock = inventoryRepository.findById(second.inventoryId()).orElseThrow();
        reducedStock.setQuantity(new BigDecimal("2"));
        inventoryRepository.saveAndFlush(reducedStock);

        mockMvc.perform(post("/api/orders/" + orderId + "/accept")
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.success").value(false));
        assertStock(first.inventoryId(), "10");
        assertStock(second.inventoryId(), "2");
        assertListing(first.listingId(), "8", ListingStatus.ACTIVE);
        assertListing(second.listingId(), "8", ListingStatus.ACTIVE);
        mockMvc.perform(get("/api/orders/" + orderId).header("Authorization", bearer(buyer.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PENDING"));
    }

    @Test
    void expiredListingsCannotBeOrderedOrAccepted() throws Exception {
        Identity seller = register("expired-seller", "Expired Seller", false, true);
        Identity buyer = register("expired-buyer", "Expired Buyer", true, false);
        Listing fixture = listing(seller, "EXPIRED", "Expiring Product", "10", "10", "4.00");
        String orderId = jsonValue(placeOrder(buyer, fixture.listingId(), "2", 201), "id");

        InventoryItem item = inventoryRepository.findById(fixture.inventoryId()).orElseThrow();
        item.setExpiryDate(LocalDate.now().minusDays(1));
        inventoryRepository.saveAndFlush(item);

        mockMvc.perform(post("/api/orders/" + orderId + "/accept")
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isConflict());
        mockMvc.perform(post("/api/orders")
                        .header("Authorization", bearer(buyer.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderJson(fixture.listingId(), "1")))
                .andExpect(status().isConflict());
        assertStock(fixture.inventoryId(), "10");
        assertListing(fixture.listingId(), "10", ListingStatus.ACTIVE);
        mockMvc.perform(get("/api/orders/" + orderId).header("Authorization", bearer(buyer.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PENDING"));
    }

    @Test
    void concurrentAcceptanceCannotOversellSharedInventory() throws Exception {
        Identity seller = register("concurrent-seller", "Concurrent Seller", false, true);
        Identity buyer = register("concurrent-buyer", "Concurrent Buyer", true, false);
        Listing fixture = listing(seller, "CONCURRENT", "Concurrent Product", "10", "10", "3.00");
        String firstOrder = jsonValue(placeOrder(buyer, fixture.listingId(), "10", 201), "id");
        String secondOrder = jsonValue(placeOrder(buyer, fixture.listingId(), "10", 201), "id");
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService executor = Executors.newFixedThreadPool(2);

        try {
            Future<Integer> first = executor.submit(() -> acceptConcurrently(firstOrder, seller, ready, start));
            Future<Integer> second = executor.submit(() -> acceptConcurrently(secondOrder, seller, ready, start));
            ready.await();
            start.countDown();
            int firstStatus = first.get();
            int secondStatus = second.get();

            assertThat(List.of(firstStatus, secondStatus)).containsExactlyInAnyOrder(200, 409);
            assertStock(fixture.inventoryId(), "0");
            assertStockStatus(fixture.inventoryId(), "OUT_OF_STOCK");
            assertListing(fixture.listingId(), "0", ListingStatus.SOLD_OUT);
            assertThat(jdbcTemplate.queryForObject(
                    "select count(*) from orders where status = 'ACCEPTED' and id in (?, ?)",
                    Integer.class, UUID.fromString(firstOrder), UUID.fromString(secondOrder)
            )).isEqualTo(1);
        } finally {
            executor.shutdownNow();
        }
    }

    private int acceptConcurrently(String orderId, Identity seller,
                                   CountDownLatch ready, CountDownLatch start) throws Exception {
        ready.countDown();
        start.await();
        return mockMvc.perform(post("/api/orders/" + orderId + "/accept")
                        .header("Authorization", bearer(seller.accessToken())))
                .andReturn()
                .getResponse()
                .getStatus();
    }

    private Listing listing(Identity seller, String sku, String productName,
                            String stock, String listedQuantity, String price) throws Exception {
        MvcResult product = mockMvc.perform(post("/products")
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(productJson(productName, sku)))
                .andExpect(status().isCreated())
                .andReturn();
        MvcResult inventory = mockMvc.perform(post("/inventory")
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(inventoryJson(productName, sku, stock)))
                .andExpect(status().isCreated())
                .andReturn();
        String inventoryId = jsonValue(inventory, "id");
        MvcResult listing = mockMvc.perform(post("/api/listings")
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(listingJson(inventoryId, listedQuantity, price)))
                .andExpect(status().isCreated())
                .andReturn();
        assertThat(jsonValue(product, "id")).isNotBlank();
        return new Listing(UUID.fromString(inventoryId), UUID.fromString(jsonValue(listing, "id")));
    }

    private MvcResult placeOrder(Identity buyer, UUID listingId, String quantity, int expectedStatus)
            throws Exception {
        return mockMvc.perform(post("/api/orders")
                        .header("Authorization", bearer(buyer.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderJson(listingId, quantity)))
                .andExpect(status().is(expectedStatus))
                .andReturn();
    }

    private Identity register(String prefix, String businessName, boolean canBuy, boolean canSell) throws Exception {
        String email = prefix + "-" + Long.toUnsignedString(System.nanoTime()) + "@example.com";
        MvcResult registered = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registrationJson(email, businessName, canBuy, canSell)))
                .andExpect(status().isCreated())
                .andReturn();
        return new Identity(jsonValue(registered, "accessToken"), jsonValue(registered, "businessId"));
    }

    private String registrationJson(String email, String businessName, boolean canBuy, boolean canSell) {
        return "{\"fullName\":\"Order Test\",\"email\":\"" + email
                + "\",\"password\":\"StrongPassword123\",\"phone\":\"9876543210\",\"business\":{"
                + "\"businessName\":\"" + businessName + "\",\"businessType\":\"RETAILER\","
                + "\"email\":\"business-" + email + "\",\"phone\":\"9876543210\","
                + "\"address\":\"1 Market Road\",\"city\":\"Thane\",\"state\":\"Maharashtra\","
                + "\"pincode\":\"400601\",\"canBuy\":" + canBuy + ",\"canSell\":" + canSell + "}}";
    }

    private String productJson(String name, String sku) {
        return "{\"name\":\"" + name + "\",\"sku\":\"" + sku
                + "\",\"category\":\"Grocery\",\"description\":\"Order test\",\"unit\":\"KG\"}";
    }

    private String inventoryJson(String name, String sku, String quantity) {
        return "{\"product\":" + productJson(name, sku)
                + ",\"quantity\":" + quantity + ",\"unitPrice\":10.00,\"batchNumber\":\"BATCH-" + sku
                + "\",\"expiryDate\":\"" + LocalDate.now().plusDays(180) + "\"}";
    }

    private String listingJson(String inventoryId, String quantity, String price) {
        return "{\"inventoryItemId\":\"" + inventoryId + "\",\"quantityAvailable\":" + quantity
                + ",\"discountedPrice\":" + price + ",\"reason\":\"EXCESS_STOCK\"}";
    }

    private String orderJson(UUID listingId, String quantity) {
        return "{\"items\":[{\"listingId\":\"" + listingId + "\",\"quantity\":" + quantity + "}]}";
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

    private void assertStock(UUID inventoryId, String expected) {
        InventoryItem item = inventoryRepository.findById(inventoryId).orElseThrow();
        assertThat(item.getQuantity()).isEqualByComparingTo(expected);
    }

    private void assertStockStatus(UUID inventoryId, String expected) {
        InventoryItem item = inventoryRepository.findById(inventoryId).orElseThrow();
        assertThat(item.getStatus().name()).isEqualTo(expected);
    }

    private void assertListing(UUID listingId, String quantity, ListingStatus status) {
        SurplusListing listing = listingRepository.findById(listingId).orElseThrow();
        assertThat(listing.getQuantityAvailable()).isEqualByComparingTo(quantity);
        assertThat(listing.getStatus()).isEqualTo(status);
    }

    private record Identity(String accessToken, String businessId) {}
    private record Listing(UUID inventoryId, UUID listingId) {}
}
