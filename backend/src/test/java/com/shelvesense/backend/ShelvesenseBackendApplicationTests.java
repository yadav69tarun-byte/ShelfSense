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

    private String jsonValue(MvcResult result, String field) throws Exception {
        String body = result.getResponse().getContentAsString();
        return body.replaceAll("(?s).*\\\"" + field + "\\\":\\\"([^\\\"]+)\\\".*", "$1");
    }

    private String refreshCookie(MvcResult result) {
        String value = result.getResponse().getHeader("Set-Cookie");
        assertThat(value).contains("HttpOnly").contains("SameSite=Strict");
        return value.replaceFirst("refreshToken=([^;]+);.*", "$1");
    }

    private String registrationJson(String email, String businessName) {
        return "{\"fullName\":\"Test Owner\",\"email\":\"" + email + "\",\"password\":\"StrongPassword123\",\"phone\":\"9876543210\",\"business\":{\"businessName\":\"" + businessName + "\",\"businessType\":\"RETAILER\",\"email\":\"business-" + email + "\",\"phone\":\"9876543210\",\"address\":\"1 Market Road\",\"city\":\"Thane\",\"state\":\"Maharashtra\",\"pincode\":\"400601\",\"canBuy\":true,\"canSell\":true}}";
    }

    private String updateJson(String businessName) {
        return "{\"businessName\":\"" + businessName + "\",\"businessType\":\"RETAILER\",\"phone\":\"9876543210\",\"address\":\"2 Market Road\",\"city\":\"Thane\",\"state\":\"Maharashtra\",\"pincode\":\"400601\",\"canBuy\":true,\"canSell\":true}";
    }
}
