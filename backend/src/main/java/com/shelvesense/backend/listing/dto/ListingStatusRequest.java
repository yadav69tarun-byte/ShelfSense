package com.shelvesense.backend.listing.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record ListingStatusRequest(
        @NotBlank @Pattern(regexp = "ACTIVE|PAUSED") String status
) {}
