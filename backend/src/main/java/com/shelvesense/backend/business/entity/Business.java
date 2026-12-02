package com.shelvesense.backend.business.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity @Table(name = "businesses")
public class Business {
    @Id private UUID id;
    @Column(nullable=false) private String businessName;
    @Column(nullable=false) private String businessType;
    @Column(nullable=false) private String email;
    @Column(nullable=false) private String phone;
    @Column(nullable=false) private String address;
    @Column(nullable=false) private String city;
    @Column(nullable=false) private String state;
    @Column(nullable=false) private String pincode;
    @Column(nullable=false) private boolean canBuy;
    @Column(nullable=false) private boolean canSell;
    @Column(nullable=false, updatable=false) private Instant createdAt;
    @Column(nullable=false) private Instant updatedAt;
    @PrePersist void created(){ id=UUID.randomUUID(); createdAt=updatedAt=Instant.now(); }
    @PreUpdate void updated(){ updatedAt=Instant.now(); }
    public UUID getId(){return id;} public String getBusinessName(){return businessName;} public void setBusinessName(String v){businessName=v;}
    public String getBusinessType(){return businessType;} public void setBusinessType(String v){businessType=v;} public String getEmail(){return email;} public void setEmail(String v){email=v;}
    public String getPhone(){return phone;} public void setPhone(String v){phone=v;} public String getAddress(){return address;} public void setAddress(String v){address=v;}
    public String getCity(){return city;} public void setCity(String v){city=v;} public String getState(){return state;} public void setState(String v){state=v;}
    public String getPincode(){return pincode;} public void setPincode(String v){pincode=v;} public boolean isCanBuy(){return canBuy;} public void setCanBuy(boolean v){canBuy=v;} public boolean isCanSell(){return canSell;} public void setCanSell(boolean v){canSell=v;}
}
