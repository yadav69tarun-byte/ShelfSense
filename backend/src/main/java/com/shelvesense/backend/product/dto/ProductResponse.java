package com.shelvesense.backend.product.dto; import java.util.UUID; public record ProductResponse(UUID id,String name,String sku,String category,String description,String unit,String imageUrl){}
