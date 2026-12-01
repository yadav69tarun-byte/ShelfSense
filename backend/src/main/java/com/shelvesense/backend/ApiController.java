package com.shelvesense.backend;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class ApiController {

    @GetMapping("/")
    public Map<String, String> home() {
        return Map.of(
                "project", "ShelfSense",
                "message", "ShelfSense Backend is running!",
                "status", "OK"
        );
    }

    @GetMapping("/api/health")
    public Map<String, String> health() {
        return Map.of(
                "application", "ShelfSense",
                "status", "UP"
        );
    }
}