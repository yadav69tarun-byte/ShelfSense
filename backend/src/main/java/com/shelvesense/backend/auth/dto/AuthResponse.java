package com.shelvesense.backend.auth.dto;
import java.util.UUID;
public record AuthResponse(String accessToken, UserResponse user){ public record UserResponse(UUID id,String fullName,String email,String role,UUID businessId,BusinessSummary business){} public record BusinessSummary(String businessName,boolean canBuy,boolean canSell){} }
