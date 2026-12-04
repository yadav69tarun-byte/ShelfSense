package com.shelvesense.backend;

import com.shelvesense.backend.auth.repository.RefreshTokenRepository;
import com.shelvesense.backend.user.repository.UserRepository;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers(disabledWithoutDocker = true)
class ShelvesenseBackendApplicationTests {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository users;

    @Autowired
    private RefreshTokenRepository refreshTokens;

	@Test
	void contextLoads() {
	}

    @Test
    void authenticationBusinessAndRefreshFlow() throws Exception {
        String email = "owner-" + System.nanoTime() + "@example.com";
        String registration = registrationJson(email, "Original Business");

        MvcResult registered = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON).content(registration))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andReturn();

        assertThat(users.findByEmailIgnoreCase(email)).hasValueSatisfying(user -> {
            assertThat(user.getPasswordHash()).startsWith("$2");
            assertThat(user.getPasswordHash()).doesNotContain("StrongPassword123");
        });

        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(registration))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.success").value(false));

        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"wrong-password\"}"))
                .andExpect(status().isUnauthorized());

        MvcResult loggedIn = mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"StrongPassword123\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.data.user.email").value(email))
                .andReturn();
        String accessToken = jsonValue(loggedIn, "accessToken");
        String refreshToken = refreshCookie(loggedIn);
        assertThat(refreshTokens.count()).isGreaterThanOrEqualTo(2);
        assertThat(refreshTokens.findAll()).allSatisfy(token -> assertThat(token.getTokenHash()).doesNotContain(refreshToken));

        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false));
        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer not-a-token"))
                .andExpect(status().isUnauthorized());

        MvcResult me = mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.user.email").value(email))
                .andReturn();
        String businessId = jsonValue(me, "businessId");

        mockMvc.perform(get("/api/businesses/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false));
        mockMvc.perform(get("/api/businesses/me").header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.businessName").value("Original Business"));
        mockMvc.perform(get("/api/businesses/" + businessId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(businessId));
        mockMvc.perform(put("/api/businesses/me").contentType(MediaType.APPLICATION_JSON)
                        .header("Authorization", "Bearer " + accessToken).content(updateJson("Updated Business")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.businessName").value("Updated Business"));

        MvcResult refreshed = mockMvc.perform(post("/api/auth/refresh").cookie(new Cookie("refreshToken", refreshToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andReturn();
        String rotatedToken = refreshCookie(refreshed);
        assertThat(rotatedToken).isNotEqualTo(refreshToken);
        mockMvc.perform(post("/api/auth/refresh").cookie(new Cookie("refreshToken", refreshToken)))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/auth/logout").cookie(new Cookie("refreshToken", rotatedToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));
        mockMvc.perform(post("/api/auth/refresh").cookie(new Cookie("refreshToken", rotatedToken)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void registrationLoginAndRefreshAcceptEveryCapabilityCombination() throws Exception {
        boolean[][] capabilities = {
                {false, false},
                {true, false},
                {false, true},
                {true, true}
        };
        String suffix = Long.toUnsignedString(System.nanoTime());

        for (int i = 0; i < capabilities.length; i++) {
            boolean canBuy = capabilities[i][0];
            boolean canSell = capabilities[i][1];
            String email = "capabilities-" + suffix + "-" + i + "@example.com";
            String registration = registrationJson(
                    email, "Capabilities Business " + i, canBuy, canSell);

            mockMvc.perform(post("/api/auth/register")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(registration))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.data.user.business.canBuy").value(canBuy))
                    .andExpect(jsonPath("$.data.user.business.canSell").value(canSell));

            MvcResult loggedIn = mockMvc.perform(post("/api/auth/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"email\":\"" + email + "\",\"password\":\"StrongPassword123\"}"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.user.business.canBuy").value(canBuy))
                    .andExpect(jsonPath("$.data.user.business.canSell").value(canSell))
                    .andReturn();

            String refreshToken = refreshCookie(loggedIn);
            MvcResult refreshed = mockMvc.perform(
                            post("/api/auth/refresh").cookie(new Cookie("refreshToken", refreshToken)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.user.business.canBuy").value(canBuy))
                    .andExpect(jsonPath("$.data.user.business.canSell").value(canSell))
                    .andReturn();

            mockMvc.perform(get("/api/businesses/me")
                            .header("Authorization", "Bearer " + jsonValue(refreshed, "accessToken")))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.canBuy").value(canBuy))
                    .andExpect(jsonPath("$.data.canSell").value(canSell));
        }
    }

    @Test
    void productsAndInventoryEnforceOwnershipAndCalculateBatchStockStatus() throws Exception {
        String suffix = Long.toUnsignedString(System.nanoTime());
        String ownerToken = registerAndGetAccessToken("owner-" + suffix + "@example.com", "Owner Business");
        String otherToken = registerAndGetAccessToken("other-" + suffix + "@example.com", "Other Business");
        String sku = "GRAI-0001";
        String productBody = productJson("Fresh Produce", "Grains");

        MvcResult productResult = mockMvc.perform(post("/products")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(productBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.sku").value(sku))
                .andReturn();
        String productId = jsonValue(productResult, "id");

        mockMvc.perform(get("/products/" + productId).header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.sku").value(sku));
        mockMvc.perform(get("/products/" + productId).header("Authorization", "Bearer " + otherToken))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/products").header("Authorization", "Bearer " + ownerToken)
                        .param("q", sku).param("category", "grains"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(productId));
        mockMvc.perform(get("/products").header("Authorization", "Bearer " + otherToken)
                        .param("q", sku))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(0));

        mockMvc.perform(post("/products")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(productBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.sku").value("GRAI-0002"));
        mockMvc.perform(put("/products/" + productId)
                        .header("Authorization", "Bearer " + otherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(productJson("Unauthorized Edit", "Grains")))
                .andExpect(status().isForbidden());

        String ownerInventory = inventoryJson(productId, "10", "80.00", "BATCH-1", "2027-06-30");
        MvcResult lowStock = mockMvc.perform(post("/inventory")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(ownerInventory))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("LOW_STOCK"))
                .andExpect(jsonPath("$.data.expiryDate").value("2027-06-30"))
                .andExpect(jsonPath("$.data.product.id").value(productId))
                .andReturn();
        String inventoryId = jsonValue(lowStock, "id");
        mockMvc.perform(get("/inventory/" + inventoryId).header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.quantity").value(10));

        mockMvc.perform(post("/inventory")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(inventoryJson(productId, "1", "80.00", "batch-1", "2027-06-30")))
                .andExpect(status().isConflict());
        mockMvc.perform(get("/inventory/" + inventoryId)
                        .header("Authorization", "Bearer " + otherToken))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/inventory").header("Authorization", "Bearer " + otherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(0));
        mockMvc.perform(get("/inventory").header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1));

        mockMvc.perform(post("/inventory")
                        .header("Authorization", "Bearer " + otherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(inventoryJson(productId, "11", "82.50", "OTHER-BUSINESS", "2028-01-31")))
                .andExpect(status().isNotFound());

        MvcResult otherProduct = mockMvc.perform(post("/products")
                        .header("Authorization", "Bearer " + otherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(productJson("Other Business Produce", "Grains")))
                .andExpect(status().isCreated())
                .andReturn();
        String otherProductId = jsonValue(otherProduct, "id");
        mockMvc.perform(post("/inventory")
                        .header("Authorization", "Bearer " + otherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(inventoryJson(otherProductId, "11", "82.50", "OTHER-BUSINESS", "2028-01-31")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"))
                .andExpect(jsonPath("$.data.product.id").value(otherProductId))
                .andExpect(jsonPath("$.data.product.name").value("Other Business Produce"));

        String updateBody = inventoryJson(productId, "0", "80.00", "BATCH-1", "2027-06-30");
        mockMvc.perform(put("/inventory/" + inventoryId)
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("OUT_OF_STOCK"))
                .andExpect(jsonPath("$.data.expiryDate").value("2027-06-30"));

        mockMvc.perform(put("/inventory/" + inventoryId)
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(inventoryJson(productId, "11", "80.00", "BATCH-1", "2027-06-30")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));
        mockMvc.perform(put("/inventory/" + inventoryId)
                        .header("Authorization", "Bearer " + otherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(inventoryJson(productId, "3", "80.00", "BATCH-1", "2027-06-30")))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/inventory")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(inventoryJson(productId, "-1", "80.00", "INVALID", "2027-06-30")))
                .andExpect(status().isBadRequest());
        mockMvc.perform(put("/products/" + productId)
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(productJson("Owner Updated Product", "Milk & Dairy")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("Owner Updated Product"))
                .andExpect(jsonPath("$.data.sku").value(sku))
                .andExpect(jsonPath("$.data.category").value("Milk & Dairy"));
        mockMvc.perform(get("/products/" + productId).header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("Owner Updated Product"));
        mockMvc.perform(delete("/inventory/" + inventoryId)
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/inventory/" + inventoryId).header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isNotFound());
    }

    @Test
    void productSkusAreCategoryBasedBusinessScopedSequentialAndConcurrentSafe() throws Exception {
        String suffix = Long.toUnsignedString(System.nanoTime());
        String ownerToken = registerAndGetAccessToken("sku-owner-" + suffix + "@example.com", "SKU Owner");

        MvcResult milk = createProduct(ownerToken, "Milk Product", "Milk & Dairy");
        String milkId = jsonValue(milk, "id");
        assertThat(jsonValue(milk, "sku")).isEqualTo("MILK-0001");
        assertThat(jsonValue(createProduct(ownerToken, "Milk Product Two", "Milk & Dairy"), "sku"))
                .isEqualTo("MILK-0002");
        assertThat(jsonValue(createProduct(ownerToken, "Grain Product", "Grains"), "sku"))
                .isEqualTo("GRAI-0001");
        assertThat(jsonValue(createProduct(ownerToken, "Vegetable Product", "Vegetables"), "sku"))
                .isEqualTo("VEGE-0001");
        assertThat(jsonValue(createProduct(ownerToken, "Fruit Product", "Fruits"), "sku"))
                .isEqualTo("FRUI-0001");
        assertThat(jsonValue(createProduct(ownerToken, "Bakery Product", "Bakery"), "sku"))
                .isEqualTo("BAKE-0001");
        assertThat(jsonValue(createProduct(ownerToken, "Tea Product", "Specialty Téa"), "sku"))
                .isEqualTo("SPEC-0001");

        mockMvc.perform(put("/products/" + milkId)
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(productJson("Milk Product Updated", "Grains")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.sku").value("MILK-0001"))
                .andExpect(jsonPath("$.data.category").value("Grains"));
        assertThat(jsonValue(createProduct(ownerToken, "Milk Product Three", "Milk & Dairy"), "sku"))
                .isEqualTo("MILK-0003");

        String secondBusinessToken = registerAndGetAccessToken(
                "sku-other-" + suffix + "@example.com", "Another SKU Business");
        assertThat(jsonValue(createProduct(secondBusinessToken, "Another Milk", "Milk & Dairy"), "sku"))
                .isEqualTo("MILK-0001");

        String concurrentBusinessToken = registerAndGetAccessToken(
                "sku-concurrent-" + suffix + "@example.com", "Concurrent SKU Business");
        int concurrentCreates = 8;
        ExecutorService executor = Executors.newFixedThreadPool(concurrentCreates);
        CountDownLatch ready = new CountDownLatch(concurrentCreates);
        CountDownLatch start = new CountDownLatch(1);
        try {
            List<Future<String>> createdSkus = new ArrayList<>();
            for (int i = 0; i < concurrentCreates; i++) {
                int productNumber = i;
                createdSkus.add(executor.submit(() -> {
                    ready.countDown();
                    if (!start.await(20, TimeUnit.SECONDS)) {
                        throw new IllegalStateException("Concurrent SKU test did not start");
                    }
                    return jsonValue(createProduct(
                            concurrentBusinessToken,
                            "Concurrent Product " + productNumber,
                            "Concurrent Grains"
                    ), "sku");
                }));
            }
            assertThat(ready.await(20, TimeUnit.SECONDS)).isTrue();
            start.countDown();
            List<String> skus = new ArrayList<>();
            for (Future<String> createdSku : createdSkus) {
                skus.add(createdSku.get(30, TimeUnit.SECONDS));
            }
            assertThat(skus).containsExactlyInAnyOrder(
                    "CONC-0001", "CONC-0002", "CONC-0003", "CONC-0004",
                    "CONC-0005", "CONC-0006", "CONC-0007", "CONC-0008"
            );
        } finally {
            executor.shutdownNow();
            assertThat(executor.awaitTermination(10, TimeUnit.SECONDS)).isTrue();
        }
    }

    private MvcResult createProduct(String token, String name, String category) throws Exception {
        return mockMvc.perform(post("/products")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(productJson(name, category)))
                .andExpect(status().isCreated())
                .andReturn();
    }

    private String registerAndGetAccessToken(String email, String businessName) throws Exception {
        MvcResult registered = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registrationJson(email, businessName)))
                .andExpect(status().isCreated())
                .andReturn();
        return jsonValue(registered, "accessToken");
    }

    private String jsonValue(MvcResult result, String field) throws Exception {
        String body = result.getResponse().getContentAsString();
        return body.replaceFirst("(?s).*?\\\"" + field + "\\\":\\\"([^\\\"]+)\\\".*", "$1");
    }

    private String refreshCookie(MvcResult result) {
        String value = result.getResponse().getHeader("Set-Cookie");
        assertThat(value).contains("HttpOnly").contains("SameSite=Strict");
        return value.replaceFirst("refreshToken=([^;]+);.*", "$1");
    }

    private String registrationJson(String email, String businessName) {
        return registrationJson(email, businessName, true, true);
    }

    private String registrationJson(String email, String businessName, boolean canBuy, boolean canSell) {
        return "{\"fullName\":\"Test Owner\",\"email\":\"" + email + "\",\"password\":\"StrongPassword123\",\"phone\":\"9876543210\",\"business\":{\"businessName\":\"" + businessName + "\",\"businessType\":\"RETAILER\",\"email\":\"business-" + email + "\",\"phone\":\"9876543210\",\"address\":\"1 Market Road\",\"city\":\"Thane\",\"state\":\"Maharashtra\",\"pincode\":\"400601\",\"canBuy\":" + canBuy + ",\"canSell\":" + canSell + "}}";
    }

    private String updateJson(String businessName) {
        return "{\"businessName\":\"" + businessName + "\",\"businessType\":\"RETAILER\",\"phone\":\"9876543210\",\"address\":\"2 Market Road\",\"city\":\"Thane\",\"state\":\"Maharashtra\",\"pincode\":\"400601\",\"canBuy\":true,\"canSell\":true}";
    }

    private String productJson(String name, String category) {
        return "{\"name\":\"" + name + "\",\"category\":\"" + category
                + "\",\"description\":\"Test product\",\"unit\":\"KG\"}";
    }

    private String inventoryJson(String productId, String quantity, String unitPrice,
                                 String batchNumber, String expiryDate) {
        return "{\"productId\":\"" + productId + "\",\"quantity\":" + quantity + ",\"unitPrice\":" + unitPrice
                + ",\"batchNumber\":\"" + batchNumber + "\",\"expiryDate\":\"" + expiryDate + "\"}";
    }
}
