package com.shelvesense.backend.auth.repository;
import com.shelvesense.backend.auth.entity.RefreshToken; import org.springframework.data.jpa.repository.JpaRepository; import java.util.*;
public interface RefreshTokenRepository extends JpaRepository<RefreshToken,UUID>{ Optional<RefreshToken> findByTokenHash(String tokenHash); }
