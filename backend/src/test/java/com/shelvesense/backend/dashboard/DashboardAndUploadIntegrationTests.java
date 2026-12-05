package com.shelvesense.backend.dashboard;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.UUID;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers(disabledWithoutDocker = true)
class DashboardAndUploadIntegrationTests {
    private static final Path UPLOAD_DIRECTORY = Path.of(
            System.getProperty("java.io.tmpdir"),
            "shelvesense-phase6-" + UUID.randomUUID()
    );

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @DynamicPropertySource
    static void uploadProperties(DynamicPropertyRegistry registry) {
        registry.add("app.uploads.directory", () -> UPLOAD_DIRECTORY.toString());
    }

    @AfterAll
    static void removeUploadedTestImages() throws IOException {
        if (Files.isDirectory(UPLOAD_DIRECTORY)) {
            try (Stream<Path> files = Files.list(UPLOAD_DIRECTORY)) {
                for (Path file : files.toList()) {
                    Files.deleteIfExists(file);
                }
            }
            Files.deleteIfExists(UPLOAD_DIRECTORY);
        }
    }

    @Test
    void dashboardCalculatesBusinessScopedMetricsAndRecentOrderPages() throws Exception {
        mockMvc.perform(get("/api/dashboard/summary")).andExpect(status().isUnauthorized());
        Identity seller = register("dashboard-seller", "Dashboard Seller", true, true);
        Identity buyer = register("dashboard-buyer", "Dashboard Buyer", true, false);
        Identity inactive = register("dashboard-inactive", "Inactive Business", false, false);

        mockMvc.perform(get("/api/dashboard/summary")
                        .header("Authorization", bearer(inactive.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalProducts").value(0))
                .andExpect(jsonPath("$.data.totalInventoryQuantity").value(0))
                .andExpect(jsonPath("$.data.activeListings").value(0))
                .andExpect(jsonPath("$.data.activeOrders").value(0))
                .andExpect(jsonPath("$.data.totalSales").value(0))
                .andExpect(jsonPath("$.data.totalPurchases").value(0));
        mockMvc.perform(get("/api/dashboard/inventory-summary")
                        .header("Authorization", bearer(inactive.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalItems").value(0))
                .andExpect(jsonPath("$.data.totalQuantity").value(0))
                .andExpect(jsonPath("$.data.activeItems").value(0))
                .andExpect(jsonPath("$.data.lowStockItems").value(0))
                .andExpect(jsonPath("$.data.outOfStockItems").value(0));
        mockMvc.perform(get("/api/dashboard/listing-summary")
                        .header("Authorization", bearer(inactive.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.activeListings").value(0))
                .andExpect(jsonPath("$.data.pausedListings").value(0))
                .andExpect(jsonPath("$.data.expiredListings").value(0))
                .andExpect(jsonPath("$.data.soldOutListings").value(0));
        mockMvc.perform(get("/api/dashboard/recent-orders")
                        .header("Authorization", bearer(inactive.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(0))
                .andExpect(jsonPath("$.data.content.length()").value(0));

        String imageUrl = uploadPng(seller);
        MvcResult product = mockMvc.perform(post("/products")
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Dashboard Rice\","
                                + "\"category\":\"Grocery\",\"description\":\"Dashboard test\","
                                + "\"unit\":\"KG\",\"imageUrl\":\"" + imageUrl + "\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.sku").value("GROC-0001"))
                .andExpect(jsonPath("$.data.imageUrl").value(imageUrl))
                .andReturn();
        String productId = value(product, "id");
        MvcResult inventory = mockMvc.perform(post("/inventory")
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(inventoryJson(productId, "8")))
                .andExpect(status().isCreated())
                .andReturn();
        String inventoryId = value(inventory, "id");
        mockMvc.perform(get("/products")
                        .header("Authorization", bearer(seller.accessToken()))
                        .param("page", "0").param("size", "100"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1));
        mockMvc.perform(get("/products")
                        .header("Authorization", bearer(seller.accessToken()))
                        .param("q", "dashboard rice")
                        .param("category", "grocery"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1));
        MvcResult listing = mockMvc.perform(post("/api/listings")
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"inventoryItemId\":\"" + inventoryId
                                + "\",\"quantityAvailable\":8,\"discountedPrice\":5.00,"
                                + "\"reason\":\"EXCESS_STOCK\",\"imageUrl\":\"" + imageUrl + "\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.imageUrl").value(imageUrl))
                .andReturn();
        String listingId = value(listing, "id");
        mockMvc.perform(put("/api/listings/" + listingId)
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"quantityAvailable\":8,\"discountedPrice\":5.00,\"reason\":\"EXCESS_STOCK\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.imageUrl").value(imageUrl));
        mockMvc.perform(get("/api/listings/mine")
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].imageUrl").value(imageUrl));
        mockMvc.perform(get("/api/listings/mine")
                        .header("Authorization", bearer(buyer.accessToken())))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/listings/" + listingId)
                        .header("Authorization", bearer(seller.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"quantityAvailable\":8,\"discountedPrice\":5.00,"
                                + "\"reason\":\"EXCESS_STOCK\",\"removeImage\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.imageUrl").doesNotExist());

        String acceptedOrder = placeOrder(buyer, listingId, "2");
        placeOrder(buyer, listingId, "1");
        Identity supplier = register(
                "dashboard-supplier",
                "Dashboard Supplier",
                false,
                true
        );
        MvcResult supplierProduct = mockMvc.perform(post("/products")
                        .header("Authorization", bearer(supplier.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Supplier Oats\",\"category\":\"Grains\","
                                + "\"description\":\"Supplier test\",\"unit\":\"KG\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        MvcResult supplierInventory = mockMvc.perform(post("/inventory")
                        .header("Authorization", bearer(supplier.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(inventoryJson(value(supplierProduct, "id"), "8")))
                .andExpect(status().isCreated())
                .andReturn();
        MvcResult supplierListing = mockMvc.perform(post("/api/listings")
                        .header("Authorization", bearer(supplier.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"inventoryItemId\":\"" + value(supplierInventory, "id")
                                + "\",\"quantityAvailable\":8,\"discountedPrice\":5.00,"
                                + "\"reason\":\"EXCESS_STOCK\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String purchaseOrder = placeOrder(
                seller,
                value(supplierListing, "id"),
                "1"
        );
        mockMvc.perform(post("/api/orders/" + purchaseOrder + "/accept")
                        .header("Authorization", bearer(supplier.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACCEPTED"));

        mockMvc.perform(get("/api/dashboard/summary")
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalProducts").value(1))
                .andExpect(jsonPath("$.data.totalInventoryQuantity").value(8))
                .andExpect(jsonPath("$.data.totalInventoryItems").value(1))
                .andExpect(jsonPath("$.data.lowStockItems").value(1))
                .andExpect(jsonPath("$.data.activeListings").value(1))
                .andExpect(jsonPath("$.data.pendingOrders").value(2))
                .andExpect(jsonPath("$.data.acceptedOrders").value(1))
                .andExpect(jsonPath("$.data.activeOrders").value(3))
                .andExpect(jsonPath("$.data.totalPurchases").value(5))
                .andExpect(jsonPath("$.data.totalSales").value(0));
        mockMvc.perform(get("/api/dashboard/inventory-summary")
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.lowStockItems").value(1));
        mockMvc.perform(get("/api/dashboard/recent-orders")
                        .header("Authorization", bearer(seller.accessToken()))
                        .param("page", "0").param("size", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(3))
                .andExpect(jsonPath("$.data.totalPages").value(3))
                .andExpect(jsonPath("$.data.content.length()").value(1));
        MvcResult sellerRecentOrders = mockMvc.perform(get("/api/dashboard/recent-orders")
                        .header("Authorization", bearer(seller.accessToken()))
                        .param("page", "0").param("size", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(3))
                .andReturn();
        assertThat(sellerRecentOrders.getResponse().getContentAsString())
                .contains("\"role\":\"BUYER\"", "\"role\":\"SELLER\"");
        mockMvc.perform(get("/api/dashboard/recent-orders")
                        .header("Authorization", bearer(buyer.accessToken()))
                        .param("page", "0").param("size", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(2))
                .andExpect(jsonPath("$.data.totalPages").value(2))
                .andExpect(jsonPath("$.data.content[0].role").value("BUYER"));
        mockMvc.perform(get("/api/dashboard/inventory-summary")
                        .header("Authorization", bearer(buyer.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalItems").value(0))
                .andExpect(jsonPath("$.data.totalQuantity").value(0));
        mockMvc.perform(get("/api/dashboard/listing-summary")
                        .header("Authorization", bearer(buyer.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.activeListings").value(0))
                .andExpect(jsonPath("$.data.pausedListings").value(0));
        mockMvc.perform(get("/api/dashboard/summary")
                        .header("Authorization", bearer(inactive.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalProducts").value(0))
                .andExpect(jsonPath("$.data.totalInventoryQuantity").value(0))
                .andExpect(jsonPath("$.data.activeListings").value(0))
                .andExpect(jsonPath("$.data.pendingOrders").value(0))
                .andExpect(jsonPath("$.data.totalPurchases").value(0));
        mockMvc.perform(get("/api/dashboard/recent-orders")
                        .header("Authorization", bearer(inactive.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(0));

        mockMvc.perform(post("/api/orders/" + acceptedOrder + "/accept")
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACCEPTED"));
        mockMvc.perform(get("/api/dashboard/summary")
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalInventoryQuantity").value(6))
                .andExpect(jsonPath("$.data.pendingOrders").value(1))
                .andExpect(jsonPath("$.data.acceptedOrders").value(2))
                .andExpect(jsonPath("$.data.activeOrders").value(3))
                .andExpect(jsonPath("$.data.totalSales").value(10));
        mockMvc.perform(get("/api/dashboard/summary")
                        .header("Authorization", bearer(buyer.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalProducts").value(0))
                .andExpect(jsonPath("$.data.totalInventoryQuantity").value(0))
                .andExpect(jsonPath("$.data.activeListings").value(0))
                .andExpect(jsonPath("$.data.totalPurchases").value(10));
        mockMvc.perform(post("/api/orders/" + acceptedOrder + "/complete")
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/dashboard/summary")
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.completedOrders").value(1))
                .andExpect(jsonPath("$.data.activeOrders").value(2));
        jdbcTemplate.update(
                "update surplus_listings set expiry_date = ? where id = ?",
                LocalDate.now().minusDays(1),
                UUID.fromString(listingId)
        );
        jdbcTemplate.update(
                "update inventory_items set expiry_date = ? where id = ?",
                LocalDate.now().minusDays(1),
                UUID.fromString(inventoryId)
        );
        mockMvc.perform(get("/api/dashboard/listing-summary")
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.activeListings").value(0))
                .andExpect(jsonPath("$.data.expiredListings").value(1));
        assertThat(jdbcTemplate.queryForObject(
                "select count(*) from flyway_schema_history where version = '6' and success",
                Integer.class
        )).isEqualTo(1);
    }

    @Test
    void imageUploadsRequireAuthenticationAndRejectInvalidContents() throws Exception {
        byte[] png = pngImage();
        MockMultipartFile validImage = new MockMultipartFile("file", "../safe.png", "image/png", png);
        mockMvc.perform(multipart("/api/uploads/images").file(validImage))
                .andExpect(status().isUnauthorized());

        Identity seller = register("upload-seller", "Upload Seller", false, true);
        mockMvc.perform(multipart("/api/uploads/images")
                        .file(new MockMultipartFile("file", "fake.png", "image/png", "invalid".getBytes()))
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isUnsupportedMediaType())
                .andExpect(jsonPath("$.success").value(false));

        MvcResult result = mockMvc.perform(multipart("/api/uploads/images")
                        .file(validImage)
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.imageUrl").exists())
                .andReturn();
        String imageUrl = value(result, "imageUrl");
        String publicPath = java.net.URI.create(imageUrl).getPath();
        String filename = publicPath.substring(publicPath.lastIndexOf('/') + 1);
        mockMvc.perform(get(publicPath))
                .andExpect(status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.content()
                        .contentType(MediaType.IMAGE_PNG))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.content()
                        .bytes(png));
        assertThat(UPLOAD_DIRECTORY.resolve(filename)).isRegularFile();

        mockMvc.perform(multipart("/api/uploads/images")
                        .file(new MockMultipartFile(
                                "file",
                                "oversized.png",
                                "image/png",
                                new byte[5 * 1024 * 1024 + 1]
                        ))
                        .header("Authorization", bearer(seller.accessToken())))
                .andExpect(status().isPayloadTooLarge())
                .andExpect(jsonPath("$.success").value(false));
    }

    private String uploadPng(Identity identity) throws Exception {
        MvcResult result = mockMvc.perform(multipart("/api/uploads/images")
                        .file(new MockMultipartFile("file", "listing.png", "image/png", pngImage()))
                        .header("Authorization", bearer(identity.accessToken())))
                .andExpect(status().isOk())
                .andReturn();
        return value(result, "imageUrl");
    }

    private Identity register(String prefix, String businessName, boolean canBuy, boolean canSell)
            throws Exception {
        String email = prefix + "-" + Long.toUnsignedString(System.nanoTime()) + "@example.com";
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Phase 6 Test\",\"email\":\"" + email
                                + "\",\"password\":\"StrongPassword123\",\"phone\":\"9876543210\","
                                + "\"business\":{\"businessName\":\"" + businessName
                                + "\",\"businessType\":\"RETAILER\",\"email\":\"business-" + email
                                + "\",\"phone\":\"9876543210\",\"address\":\"1 Market Road\","
                                + "\"city\":\"Thane\",\"state\":\"Maharashtra\",\"pincode\":\"400601\","
                                + "\"canBuy\":" + canBuy + ",\"canSell\":" + canSell + "}}"))
                .andExpect(status().isCreated())
                .andReturn();
        return new Identity(value(result, "accessToken"));
    }

    private String placeOrder(Identity buyer, String listingId, String quantity) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/orders")
                        .header("Authorization", bearer(buyer.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"listingId\":\"" + listingId + "\",\"quantity\":" + quantity + "}]}"))
                .andExpect(status().isCreated())
                .andReturn();
        return value(result, "id");
    }

    private String inventoryJson(String productId, String quantity) {
        return "{\"productId\":\"" + productId
                + "\",\"quantity\":" + quantity + ",\"unitPrice\":10.00,\"batchNumber\":\"BATCH-" + productId
                + "\",\"expiryDate\":\"" + LocalDate.now().plusDays(180) + "\"}";
    }

    private String value(MvcResult result, String property) throws Exception {
        String body = result.getResponse().getContentAsString();
        String value = body.replaceFirst("(?s).*?\"" + property + "\":\"([^\"]+)\".*", "$1");
        assertThat(value).isNotEqualTo(body);
        return value;
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }

    private byte[] pngImage() throws IOException {
        BufferedImage image = new BufferedImage(4, 4, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        ImageIO.write(image, "png", output);
        return output.toByteArray();
    }

    private record Identity(String accessToken) {}
}
