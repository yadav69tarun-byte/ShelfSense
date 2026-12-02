package com.shelvesense.backend.order.entity;

import com.shelvesense.backend.business.entity.Business;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "order_status_history")
public class OrderStatusHistory {
    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id", nullable = false)
    private CustomerOrder order;

    @Enumerated(EnumType.STRING)
    @Column(name = "from_status", length = 20)
    private OrderStatus fromStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "to_status", nullable = false, length = 20)
    private OrderStatus toStatus;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "actor_business_id", nullable = false)
    private Business actorBusiness;

    @Column(length = 500)
    private String note;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void prePersist() {
        id = UUID.randomUUID();
        createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public CustomerOrder getOrder() { return order; }
    public void setOrder(CustomerOrder value) { order = value; }
    public OrderStatus getFromStatus() { return fromStatus; }
    public void setFromStatus(OrderStatus value) { fromStatus = value; }
    public OrderStatus getToStatus() { return toStatus; }
    public void setToStatus(OrderStatus value) { toStatus = value; }
    public Business getActorBusiness() { return actorBusiness; }
    public void setActorBusiness(Business value) { actorBusiness = value; }
    public String getNote() { return note; }
    public void setNote(String value) { note = value; }
    public Instant getCreatedAt() { return createdAt; }
}
