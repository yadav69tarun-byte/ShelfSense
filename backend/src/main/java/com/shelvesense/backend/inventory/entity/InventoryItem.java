package com.shelvesense.backend.inventory.entity;

import com.shelvesense.backend.business.entity.Business;
import com.shelvesense.backend.product.entity.Product;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "inventory_items")
public class InventoryItem {
    private static final BigDecimal LOW_STOCK_THRESHOLD = BigDecimal.TEN;

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "business_id", nullable = false)
    private Business business;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    @Column(nullable = false, precision = 19, scale = 3)
    private BigDecimal quantity;

    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal unitPrice;

    @Column(nullable = false, length = 100)
    private String batchNumber;

    private LocalDate expiryDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private InventoryStatus status;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private Instant updatedAt;

    @PrePersist
    void prePersist() {
        id = UUID.randomUUID();
        createdAt = updatedAt = Instant.now();
        calculateStatus();
    }

    @PreUpdate
    void preUpdate() {
        updatedAt = Instant.now();
        calculateStatus();
    }

    private void calculateStatus() {
        if (quantity == null || quantity.signum() == 0) {
            status = InventoryStatus.OUT_OF_STOCK;
        } else if (quantity.compareTo(LOW_STOCK_THRESHOLD) <= 0) {
            status = InventoryStatus.LOW_STOCK;
        } else {
            status = InventoryStatus.ACTIVE;
        }
    }

    public UUID getId() { return id; }
    public Business getBusiness() { return business; }
    public void setBusiness(Business value) { business = value; }
    public Product getProduct() { return product; }
    public void setProduct(Product value) { product = value; }
    public BigDecimal getQuantity() { return quantity; }
    public void setQuantity(BigDecimal value) { quantity = value; calculateStatus(); }
    public BigDecimal getUnitPrice() { return unitPrice; }
    public void setUnitPrice(BigDecimal value) { unitPrice = value; }
    public String getBatchNumber() { return batchNumber; }
    public void setBatchNumber(String value) { batchNumber = value.strip(); }
    public LocalDate getExpiryDate() { return expiryDate; }
    public void setExpiryDate(LocalDate value) { expiryDate = value; }
    public InventoryStatus getStatus() { return status; }
}
