package com.shelvesense.backend.listing.controller;

import com.shelvesense.backend.common.dto.ApiResponse;
import com.shelvesense.backend.common.dto.PageResponse;
import com.shelvesense.backend.listing.dto.CreateListingRequest;
import com.shelvesense.backend.listing.dto.ListingStatusRequest;
import com.shelvesense.backend.listing.dto.SurplusListingResponse;
import com.shelvesense.backend.listing.dto.UpdateListingRequest;
import com.shelvesense.backend.listing.service.SurplusListingService;
import com.shelvesense.backend.user.entity.User;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.math.BigDecimal;
import java.net.URI;
import java.util.UUID;

@Validated
@RestController
@RequestMapping("/api/listings")
public class SurplusListingController {
    private final SurplusListingService listings;

    public SurplusListingController(SurplusListingService listings) {
        this.listings = listings;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<SurplusListingResponse>>> browse(
            @AuthenticationPrincipal User user,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String city,
            @RequestParam(required = false) UUID businessId,
            @RequestParam(required = false) @DecimalMin("0.00") BigDecimal minPrice,
            @RequestParam(required = false) @DecimalMin("0.00") BigDecimal maxPrice,
            @RequestParam(required = false) @DecimalMin("0.00") @DecimalMax("100.00") BigDecimal minDiscount,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "10") @Min(1) @Max(100) int size,
            @RequestParam(defaultValue = "createdAt")
            @Pattern(regexp = "price|createdAt|discountPercentage") String sortBy,
            @RequestParam(defaultValue = "DESC")
            @Pattern(regexp = "ASC|DESC") String sortDirection) {
        return ResponseEntity.ok(ApiResponse.success(
                "Listings retrieved successfully",
                listings.browse(
                        user, search, category, city, businessId, minPrice, maxPrice, minDiscount,
                        page, size, sortBy, sortDirection
                )
        ));
    }

    @GetMapping("/mine")
    public ResponseEntity<ApiResponse<PageResponse<SurplusListingResponse>>> mine(
            @AuthenticationPrincipal User user,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return ResponseEntity.ok(ApiResponse.success(
                "Your listings retrieved successfully",
                listings.mine(user, page, size)
        ));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<SurplusListingResponse>> create(
            @Valid @RequestBody CreateListingRequest request,
            @AuthenticationPrincipal User user) {
        SurplusListingResponse listing = listings.create(request, user);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(listing.id())
                .toUri();
        return ResponseEntity.created(location)
                .body(ApiResponse.success("Listing created successfully", listing));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<SurplusListingResponse>> get(
            @PathVariable UUID id,
            @AuthenticationPrincipal User user) {
        return ResponseEntity.ok(ApiResponse.success("Listing retrieved successfully", listings.get(id, user)));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<SurplusListingResponse>> update(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateListingRequest request,
            @AuthenticationPrincipal User user) {
        return ResponseEntity.ok(ApiResponse.success("Listing updated successfully", listings.update(id, request, user)));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<ApiResponse<SurplusListingResponse>> changeStatus(
            @PathVariable UUID id,
            @Valid @RequestBody ListingStatusRequest request,
            @AuthenticationPrincipal User user) {
        return ResponseEntity.ok(ApiResponse.success("Listing status updated successfully", listings.changeStatus(id, request, user)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> cancel(@PathVariable UUID id, @AuthenticationPrincipal User user) {
        listings.cancel(id, user);
        return ResponseEntity.noContent().build();
    }
}
