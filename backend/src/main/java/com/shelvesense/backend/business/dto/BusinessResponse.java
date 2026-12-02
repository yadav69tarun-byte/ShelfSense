package com.shelvesense.backend.business.dto; import java.util.UUID;
public record BusinessResponse(UUID id,String businessName,String businessType,String email,String phone,String address,String city,String state,String pincode,boolean canBuy,boolean canSell){}
