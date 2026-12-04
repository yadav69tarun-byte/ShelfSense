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
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigInteger;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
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
    public PageResponse<ProductResponse> list(User user,
                                              String query,
                                              String category,
                                              int page,
                                              int size,
                                              String sort) {
        Business business = requireSeller(user);
        String normalizedQuery = blank(query);
        String normalizedCategory = blank(category);
        Specification<Product> filters = (root, criteriaQuery, builder) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(builder.equal(root.get("createdByBusiness").get("id"), business.getId()));
            if (normalizedQuery != null) {
                String pattern = "%" + normalizedQuery.toLowerCase(Locale.ROOT) + "%";
                predicates.add(builder.or(
                        builder.like(builder.lower(root.<String>get("name")), pattern),
                        builder.like(builder.lower(root.<String>get("sku")), pattern)
                ));
            }
            if (normalizedCategory != null) {
                predicates.add(builder.equal(
                        builder.lower(root.<String>get("category")),
                        normalizedCategory.toLowerCase(Locale.ROOT)
                ));
            }
            return builder.and(predicates.toArray(Predicate[]::new));
        };
        return PageResponse.from(
                products.findAll(filters, PageRequest.of(page, size, Sort.by(sort))),
                this::toResponse
        );
    }

    @Transactional(readOnly = true)
    public ProductResponse get(UUID id, User user) {
        Business business = requireSeller(user);
        Product product = products.findByIdAndCreatedByBusiness_Id(id, business.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Product not found"));
        return toResponse(product);
    }

    @Transactional
    public ProductResponse create(ProductRequest request, User user) {
        Business business = businesses.findByIdForUpdate(user.getBusiness().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Business not found"));
        if (!business.isCanSell()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Seller capability is required");
        }

        Product product = new Product();
        apply(product, request);
        product.setSku(nextSku(business.getId(), categoryPrefix(request.category())));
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
        apply(product, request);
        return toResponse(product);
    }

    @Transactional(readOnly = true)
    public Product findOwnedProduct(UUID id, Business business) {
        return products.findByIdAndCreatedByBusiness_Id(id, business.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Product not found"));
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
        product.setCategory(request.category().strip());
        product.setDescription(request.description());
        product.setUnit(request.unit().strip());
        product.setImageUrl(request.imageUrl());
    }

    private String nextSku(UUID businessId, String prefix) {
        String skuPrefix = prefix + "-";
        BigInteger nextNumber = products.findSkusByBusinessAndPrefix(businessId, skuPrefix).stream()
                .map(sku -> sku.toUpperCase(Locale.ROOT))
                .map(sku -> sku.substring(skuPrefix.length()))
                .filter(suffix -> suffix.matches("[0-9]+"))
                .map(BigInteger::new)
                .max(BigInteger::compareTo)
                .orElse(BigInteger.ZERO)
                .add(BigInteger.ONE);
        return skuPrefix + String.format(Locale.ROOT, "%04d", nextNumber);
    }

    private String categoryPrefix(String category) {
        String normalized = Normalizer.normalize(category.strip(), Normalizer.Form.NFKD)
                .replaceAll("\\p{M}", "")
                .toUpperCase(Locale.ROOT);
        return switch (normalized) {
            case "MILK & DAIRY", "MILK AND DAIRY" -> "MILK";
            case "GRAINS" -> "GRAI";
            case "VEGETABLES" -> "VEGE";
            case "FRUITS" -> "FRUI";
            case "BAKERY" -> "BAKE";
            default -> {
                String safePrefix = normalized.replaceAll("[^A-Z0-9]", "");
                yield safePrefix.isEmpty()
                        ? "PROD"
                        : safePrefix.substring(0, Math.min(4, safePrefix.length()));
            }
        };
    }

    private String blank(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }
}
