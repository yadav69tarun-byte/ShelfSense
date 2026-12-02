package com.shelvesense.backend.order.controller;

import com.shelvesense.backend.common.dto.ApiResponse;
import com.shelvesense.backend.common.dto.PageResponse;
import com.shelvesense.backend.order.dto.OrderResponse;
import com.shelvesense.backend.order.dto.PlaceOrderRequest;
import com.shelvesense.backend.order.dto.RejectOrderRequest;
import com.shelvesense.backend.order.entity.OrderView;
import com.shelvesense.backend.order.service.OrderService;
import com.shelvesense.backend.user.entity.User;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;
import java.util.UUID;

@Validated
@RestController
@RequestMapping("/api/orders")
public class OrderController {
    private final OrderService orders;

    public OrderController(OrderService orders) {
        this.orders = orders;
    }

    @PostMapping
    public ResponseEntity<ApiResponse<OrderResponse>> place(
            @Valid @RequestBody PlaceOrderRequest request,
            @AuthenticationPrincipal User user) {
        OrderResponse order = orders.place(request, user);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(order.id())
                .toUri();
        return ResponseEntity.created(location)
                .body(ApiResponse.success("Order placed successfully. Waiting for seller acceptance.", order));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<OrderResponse>>> list(
            @AuthenticationPrincipal User user,
            @RequestParam(defaultValue = "ALL") @Pattern(regexp = "ALL|BUYER|SELLER") String view,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return ResponseEntity.ok(ApiResponse.success(
                "Orders retrieved successfully",
                orders.list(user, OrderView.valueOf(view), page, size)
        ));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<OrderResponse>> get(
            @PathVariable UUID id,
            @AuthenticationPrincipal User user) {
        return ResponseEntity.ok(ApiResponse.success("Order retrieved successfully", orders.get(id, user)));
    }

    @PostMapping("/{id}/accept")
    public ResponseEntity<ApiResponse<OrderResponse>> accept(
            @PathVariable UUID id,
            @AuthenticationPrincipal User user) {
        return ResponseEntity.ok(ApiResponse.success("Order accepted successfully", orders.accept(id, user)));
    }

    @PostMapping("/{id}/reject")
    public ResponseEntity<ApiResponse<OrderResponse>> reject(
            @PathVariable UUID id,
            @Valid @RequestBody RejectOrderRequest request,
            @AuthenticationPrincipal User user) {
        return ResponseEntity.ok(ApiResponse.success("Order rejected successfully", orders.reject(id, request.reason(), user)));
    }

    @PostMapping("/{id}/cancel")
    public ResponseEntity<ApiResponse<OrderResponse>> cancel(
            @PathVariable UUID id,
            @AuthenticationPrincipal User user) {
        return ResponseEntity.ok(ApiResponse.success("Order cancelled successfully", orders.cancel(id, user)));
    }

    @PostMapping("/{id}/complete")
    public ResponseEntity<ApiResponse<OrderResponse>> complete(
            @PathVariable UUID id,
            @AuthenticationPrincipal User user) {
        return ResponseEntity.ok(ApiResponse.success("Order completed successfully", orders.complete(id, user)));
    }
}
