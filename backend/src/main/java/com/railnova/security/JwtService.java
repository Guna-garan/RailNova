package com.railnova.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.Date;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class JwtService {
    private final SecretKey key;
    private final Duration accessTtl;

    public JwtService(@Value("${railnova.jwt.secret}") String base64Secret,
                      @Value("${railnova.jwt.access-ttl-minutes}") long accessTtlMinutes) {
        byte[] bytes = decode(base64Secret.trim());
        if (bytes.length < 32) {
            throw new IllegalStateException("JWT_SECRET must be a base64 value of at least 32 bytes.");
        }
        this.key = Keys.hmacShaKeyFor(bytes);
        this.accessTtl = Duration.ofMinutes(accessTtlMinutes);
    }

    /** Accepts standard or URL-safe base64 and fails with a message that says how to fix it. */
    private static byte[] decode(String secret) {
        try {
            return Decoders.BASE64.decode(secret);
        } catch (RuntimeException e) {
            try {
                return Decoders.BASE64URL.decode(secret);
            } catch (RuntimeException e2) {
                throw new IllegalStateException("JWT_SECRET is not valid base64. Generate one with: openssl rand -base64 48", e2);
            }
        }
    }

    public long accessTtlSeconds() { return accessTtl.toSeconds(); }

    public String issue(UUID userId, Collection<String> roles) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(userId.toString())
                .claim("roles", List.copyOf(roles))
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(accessTtl)))
                .signWith(key)
                .compact();
    }

    /** Returns empty for any invalid, tampered or expired token. */
    public Optional<AuthenticatedUser> parse(String token) {
        try {
            Claims c = Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
            if (c.get("purpose") != null) return Optional.empty(); // scoped tokens are never login tokens
            @SuppressWarnings("unchecked")
            List<String> roles = c.get("roles", List.class);
            return Optional.of(new AuthenticatedUser(UUID.fromString(c.getSubject()), roles == null ? List.of() : roles));
        } catch (JwtException | IllegalArgumentException e) {
            return Optional.empty();
        }
    }

    public long reverifyTtlSeconds() { return 300; }

    /** Proof that the passenger re-entered their password a moment ago. Valid for five minutes and only for that purpose. */
    public String issueReverify(UUID userId) {
        Instant now = Instant.now();
        return Jwts.builder().subject(userId.toString()).claim("purpose", "reverify")
                .issuedAt(Date.from(now)).expiration(Date.from(now.plusSeconds(reverifyTtlSeconds()))).signWith(key).compact();
    }

    public Optional<UUID> parseReverify(String token) {
        if (token == null || token.isBlank()) return Optional.empty();
        try {
            Claims c = Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
            return "reverify".equals(c.get("purpose", String.class)) ? Optional.of(UUID.fromString(c.getSubject())) : Optional.empty();
        } catch (JwtException | IllegalArgumentException e) {
            return Optional.empty();
        }
    }
}
