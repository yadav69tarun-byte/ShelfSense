package com.shelvesense.backend.auth.entity;
import com.shelvesense.backend.user.entity.User; import jakarta.persistence.*; import java.time.Instant; import java.util.UUID;
@Entity @Table(name="refresh_tokens") public class RefreshToken {
 @Id private UUID id; @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="user_id",nullable=false) private User user; @Column(name="token_hash",nullable=false,unique=true,length=64) private String tokenHash; @Column(nullable=false) private Instant expiresAt; private Instant revokedAt; @Column(nullable=false,updatable=false) private Instant createdAt;
 @PrePersist void created(){id=UUID.randomUUID();createdAt=Instant.now();} public UUID getId(){return id;} public User getUser(){return user;} public void setUser(User v){user=v;} public String getTokenHash(){return tokenHash;} public void setTokenHash(String v){tokenHash=v;} public Instant getExpiresAt(){return expiresAt;} public void setExpiresAt(Instant v){expiresAt=v;} public Instant getRevokedAt(){return revokedAt;} public void revoke(){revokedAt=Instant.now();} public boolean usable(){return revokedAt==null&&expiresAt.isAfter(Instant.now());}
}
