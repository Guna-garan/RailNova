package com.railnova.auth;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface RefreshTokenRepository extends JpaRepository<RefreshToken, UUID> {
    Optional<RefreshToken> findByTokenHash(String tokenHash);

    /** Rotates a token atomically: only the first caller can claim it. */
    @Modifying
    @Query("update RefreshToken t set t.revokedAt = current_timestamp where t.id = ?1 and t.revokedAt is null")
    int revokeIfActive(UUID id);

    @Modifying
    @Query("update RefreshToken t set t.revokedAt = current_timestamp where t.familyId = ?1 and t.revokedAt is null")
    int revokeFamily(UUID familyId);

    @Modifying
    @Query("update RefreshToken t set t.revokedAt = current_timestamp where t.userId = ?1 and t.revokedAt is null")
    int revokeAllForUser(UUID userId);
}
