package com.shelvesense.backend.user.entity;
import com.shelvesense.backend.business.entity.Business;
import jakarta.persistence.*;
import java.time.Instant; import java.util.UUID;
@Entity @Table(name="users") public class User {
 @Id private UUID id; @Column(nullable=false) private String fullName; @Column(nullable=false,unique=true) private String email; @Column(nullable=false) private String passwordHash; @Column(nullable=false) private String phone;
 @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="business_id",nullable=false) private Business business;
 @Enumerated(EnumType.STRING) @Column(nullable=false) private UserRole role; @Column(nullable=false) private boolean active; @Column(nullable=false,updatable=false) private Instant createdAt; @Column(nullable=false) private Instant updatedAt;
 @PrePersist void created(){id=UUID.randomUUID();createdAt=updatedAt=Instant.now();} @PreUpdate void updated(){updatedAt=Instant.now();}
 public UUID getId(){return id;} public String getFullName(){return fullName;} public void setFullName(String v){fullName=v;} public String getEmail(){return email;} public void setEmail(String v){email=v.toLowerCase();} public String getPasswordHash(){return passwordHash;} public void setPasswordHash(String v){passwordHash=v;} public String getPhone(){return phone;} public void setPhone(String v){phone=v;} public Business getBusiness(){return business;} public void setBusiness(Business v){business=v;} public UserRole getRole(){return role;} public void setRole(UserRole v){role=v;} public boolean isActive(){return active;} public void setActive(boolean v){active=v;}
}
