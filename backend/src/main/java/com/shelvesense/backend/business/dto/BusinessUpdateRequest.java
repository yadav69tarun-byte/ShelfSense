package com.shelvesense.backend.business.dto; import jakarta.validation.constraints.*;
public record BusinessUpdateRequest(@NotBlank String businessName,@NotBlank String businessType,@NotBlank String phone,@NotBlank String address,@NotBlank String city,@NotBlank String state,@NotBlank String pincode,boolean canBuy,boolean canSell){}
