package com.shelvesense.backend;

import com.shelvesense.backend.common.dto.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class ApiController {

    @GetMapping("/")
    public ResponseEntity<ApiResponse<Map<String, String>>> home() {
        return ResponseEntity.ok(ApiResponse.success(
                "ShelfSense Backend is running",
                Map.of("project", "ShelfSense", "status", "UP")
        ));
    }

    @GetMapping("/api/health")
    public ResponseEntity<ApiResponse<Map<String, String>>> health() {
        return ResponseEntity.ok(ApiResponse.success(
                "Health check completed successfully",
                Map.of("application", "ShelfSense", "status", "UP")
        ));
    }
}
