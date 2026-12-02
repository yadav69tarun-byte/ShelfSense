package com.shelvesense.backend.dashboard.dto;

public record ListingSummaryResponse(
        long activeListings,
        long expiredListings,
        long pausedListings,
        long soldOutListings
) {}
