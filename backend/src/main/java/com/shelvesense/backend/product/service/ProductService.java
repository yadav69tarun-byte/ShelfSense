package com.shelvesense.backend.product.service;

import com.shelvesense.backend.business.entity.Business;
import com.shelvesense.backend.business.repository.BusinessRepository;
import com.shelvesense.backend.common.dto.PageResponse;
import com.shelvesense.backend.common.exception.ApiException;
import com.shelvesense.backend.product.dto.ProductRequest;
import com.shelvesense.backend.product.dto.ProductResponse;
import com.shelvesense.backend.product.entity.Product;
import com.shelvesense.backend.product.repository.ProductRepository;
import com.shelvesense.backend.user.entity.User;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.UUID;

@Service
public class ProductService {
    private final ProductRepository products;
    private final BusinessRepository businesses;

    public ProductService(ProductRepository products, BusinessRepository businesses) {
        this.products = products;
        this.businesses = businesses;
    }

    @Transactional(readOnly = true)
    public PageResponse<ProductResponse> list(String query, String category, int page, int size, String sort) {
        return PageResponse.from(
                products.search(blank(query), blank(category), PageRequest.of(page, size, Sort.by(sort))),
                this::toResponse
        );
    }

    @Transactional(readOnly = true)
    public ProductResponse get(UUID id) {
        return toResponse(findProduct(id));
    }

    @Transactional
    public ProductResponse create(ProductRequest request, User user) {
        Business business = requireSeller(user);
        if (products.existsBySkuIgnoreCase(request.sku())) {
            throw new ApiException(HttpStatus.CONFLICT, "SKU is already registered");
        }

        Product product = new Product();
        apply(product, request);
        product.setCreatedByBusiness(business);
        return toResponse(products.save(product));
    }

    @Transactional
    public ProductResponse update(UUID id, ProductRequest request, User user) {
        Business business = requireSeller(user);
        Product product = findProduct(id);
        if (!product.getCreatedByBusiness().getId().equals(business.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the creating business can update this product");
        }
        if (products.existsBySkuIgnoreCaseAndIdNot(request.sku(), id)) {
            throw new ApiException(HttpStatus.CONFLICT, "SKU is already registered");
        }

        apply(product, request);
        return toResponse(product);
    }

    @Transactional
    public Product resolveForInventory(ProductRequest request, User user) {
        Business business = requireSeller(user);
        return products.findBySkuIgnoreCase(request.sku()).orElseGet(() -> {
            Product product = new Product();
            apply(product, request);
            product.setCreatedByBusiness(business);
            return products.save(product);
        });
    }

    @Transactional(readOnly = true)
    public Product findProduct(UUID id) {
        return products.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Product not found"));
    }

    @Transactional(readOnly = true)
    public Business requireSeller(User user) {
        Business business = businesses.findById(user.getBusiness().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Business not found"));
        if (!business.isCanSell()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Seller capability is required");
        }
        return business;
    }

    public ProductResponse toResponse(Product product) {
        return new ProductResponse(
                product.getId(),
                product.getName(),
                product.getSku(),
                product.getCategory(),
                product.getDescription(),
                product.getUnit(),
                product.getImageUrl()
        );
    }

    private void apply(Product product, ProductRequest request) {
        product.setName(request.name().strip());
        product.setSku(request.sku().strip().toUpperCase(Locale.ROOT));
        product.setCategory(request.category().strip());
        product.setDescription(request.description());
        product.setUnit(request.unit().strip());
        product.setImageUrl(request.imageUrl());
    }

    private String blank(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }
}
