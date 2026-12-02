package com.shelvesense.backend.common.dto;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class ApiResponseTests {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void successResponseUsesContractFields() {
        ApiResponse<Map<String, String>> response = ApiResponse.success("Completed", Map.of("status", "UP"));

        assertThat(response.success()).isTrue();
        assertThat(response.message()).isEqualTo("Completed");
        assertThat(response.data()).containsEntry("status", "UP");
        assertThat(response.errors()).isNull();
        assertThat(response.timestamp()).isNotNull();
    }

    @Test
    void successResponseOmitsErrorFieldsFromJson() throws Exception {
        String json = objectMapper.writeValueAsString(ApiResponse.success("Completed", Map.of("status", "UP")));

        assertThat(json).doesNotContain("errors");
    }
}
