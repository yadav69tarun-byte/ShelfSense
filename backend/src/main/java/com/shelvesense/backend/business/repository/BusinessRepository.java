package com.shelvesense.backend.business.repository;
import com.shelvesense.backend.business.entity.Business;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
public interface BusinessRepository extends JpaRepository<Business, UUID> {}
