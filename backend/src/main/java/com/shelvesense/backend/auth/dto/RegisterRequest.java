package com.shelvesense.backend.auth.dto;
import jakarta.validation.Valid; import jakarta.validation.constraints.*;
public record RegisterRequest(@NotBlank String fullName,@NotBlank @Email String email,@NotBlank @Size(min=8,max=100) String password,@NotBlank String phone,@NotNull @Valid BusinessRegistration business) {
 public record BusinessRegistration(@NotBlank String businessName,@NotBlank String businessType,@NotBlank @Email String email,@NotBlank String phone,@NotBlank String address,@NotBlank String city,@NotBlank String state,@NotBlank String pincode,boolean canBuy,boolean canSell){}
}
