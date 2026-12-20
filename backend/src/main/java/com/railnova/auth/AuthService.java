package com.railnova.auth;

import com.railnova.common.AuditService;
import com.railnova.exception.ApiException;
import com.railnova.security.JwtService;
import com.railnova.user.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {
    /** A freshly issued session: the access token goes in the body, the refresh token in an HttpOnly cookie. */
    public record Session(AuthResponse body, String refreshToken, Duration refreshTtl) {}

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String BAD_LOGIN = "Email or password is incorrect.";

    private final UserRepository users;
    private final RoleRepository roles;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final AuditService audit;
    private final Duration refreshTtl;
    private final int maxFailed;
    private final Duration lockFor;
    private final String dummyHash;

    public AuthService(UserRepository users, RoleRepository roles, RefreshTokenRepository refreshTokens,
                       PasswordEncoder encoder, JwtService jwt, AuditService audit,
                       @Value("${railnova.jwt.refresh-ttl-days}") long refreshDays,
                       @Value("${railnova.auth.max-failed-attempts}") int maxFailed,
                       @Value("${railnova.auth.lock-minutes}") long lockMinutes) {
        this.users = users; this.roles = roles; this.refreshTokens = refreshTokens; this.encoder = encoder;
        this.jwt = jwt; this.audit = audit;
        this.refreshTtl = Duration.ofDays(refreshDays);
        this.maxFailed = maxFailed;
        this.lockFor = Duration.ofMinutes(lockMinutes);
        this.dummyHash = encoder.encode("not-a-real-password");
    }

    @Transactional
    public UserResponse register(RegisterRequest req, String ip) {
        String email = req.email().trim().toLowerCase();
        if (users.existsByEmailIgnoreCase(email)) throw emailTaken();
        User u = new User(email, encoder.encode(req.password()), req.fullName().trim());
        u.getRoles().add(roles.findByName("PASSENGER").orElseThrow());
        try {
            users.saveAndFlush(u);
        } catch (DataIntegrityViolationException e) {
            throw emailTaken(); // lost a race with a concurrent registration
        }
        audit.record(u.getId(), "USER_REGISTERED", "user", u.getId().toString(), ip);
        return UserResponse.from(u);
    }

    // Failed-attempt counters must persist even though the request ends in an error.
    @Transactional(noRollbackFor = ApiException.class)
    public Session login(LoginRequest req, String ip, String userAgent) {
        User u = users.findByEmailIgnoreCase(req.email().trim()).orElse(null);
        if (u == null) {
            encoder.matches(req.password(), dummyHash); // keep timing similar for unknown emails
            throw new ApiException(HttpStatus.UNAUTHORIZED, "BAD_CREDENTIALS", BAD_LOGIN);
        }
        if (u.getLockedUntil() != null && u.getLockedUntil().isAfter(Instant.now())) {
            audit.record(u.getId(), "LOGIN_BLOCKED_LOCKED", "user", u.getId().toString(), ip);
            throw new ApiException(HttpStatus.LOCKED, "ACCOUNT_LOCKED",
                    "Too many unsuccessful attempts. Please try again in " + lockFor.toMinutes() + " minutes.");
        }
        if (!u.isEnabled() || !encoder.matches(req.password(), u.getPasswordHash())) {
            int failed = u.getFailedAttempts() + 1;
            u.setFailedAttempts(failed);
            if (failed >= maxFailed) { u.setLockedUntil(Instant.now().plus(lockFor)); u.setFailedAttempts(0); }
            audit.record(u.getId(), "LOGIN_FAILED", "user", u.getId().toString(), ip);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "BAD_CREDENTIALS", BAD_LOGIN);
        }
        u.setFailedAttempts(0);
        u.setLockedUntil(null);
        audit.record(u.getId(), "LOGIN_SUCCEEDED", "user", u.getId().toString(), ip);
        return issue(u, UUID.randomUUID(), userAgent);
    }

    // Reuse detection must commit the family revocation even though the request then fails.
    @Transactional(noRollbackFor = ApiException.class)
    public Session refresh(String rawToken, String ip, String userAgent) {
        if (rawToken == null || rawToken.isBlank()) throw sessionExpired();
        RefreshToken old = refreshTokens.findByTokenHash(sha256(rawToken)).orElseThrow(AuthService::sessionExpired);
        if (old.getRevokedAt() != null) {
            refreshTokens.revokeFamily(old.getFamilyId()); // a used token came back: assume theft, end the whole session
            audit.record(old.getUserId(), "REFRESH_REUSE_DETECTED", "user", old.getUserId().toString(), ip);
            throw sessionExpired();
        }
        if (old.getExpiresAt().isBefore(Instant.now())) throw sessionExpired();
        User u = users.findById(old.getUserId()).filter(User::isEnabled).orElseThrow(AuthService::sessionExpired);
        // Claim the token with a conditional update. Two concurrent refreshes cannot both mint a session.
        if (refreshTokens.revokeIfActive(old.getId()) == 0) throw sessionExpired();
        return issue(u, old.getFamilyId(), userAgent);
    }

    @Transactional
    public void logout(String rawToken, String ip) {
        if (rawToken == null || rawToken.isBlank()) return;
        refreshTokens.findByTokenHash(sha256(rawToken)).ifPresent(t -> {
            refreshTokens.revokeFamily(t.getFamilyId());
            audit.record(t.getUserId(), "LOGOUT", "user", t.getUserId().toString(), ip);
        });
    }

    public record Reverified(String reverifyToken, long expiresIn) {}

    /** Asks for the password again before a sensitive step. Wrong guesses count towards the same lock-out as sign-in. */
    @Transactional(noRollbackFor = ApiException.class)
    public Reverified reverify(UUID userId, String password, String ip) {
        User u = users.findById(userId).filter(User::isEnabled).orElseThrow(AuthService::sessionExpired);
        if (u.getLockedUntil() != null && u.getLockedUntil().isAfter(Instant.now())) {
            throw new ApiException(HttpStatus.LOCKED, "ACCOUNT_LOCKED", "Too many unsuccessful attempts. Please try again in " + lockFor.toMinutes() + " minutes.");
        }
        if (!encoder.matches(password, u.getPasswordHash())) {
            int failed = u.getFailedAttempts() + 1;
            u.setFailedAttempts(failed);
            if (failed >= maxFailed) { u.setLockedUntil(Instant.now().plus(lockFor)); u.setFailedAttempts(0); }
            audit.record(u.getId(), "REVERIFY_FAILED", "user", u.getId().toString(), ip);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "BAD_PASSWORD", "That password is not correct.");
        }
        u.setFailedAttempts(0);
        audit.record(u.getId(), "REVERIFIED", "user", u.getId().toString(), ip);
        return new Reverified(jwt.issueReverify(u.getId()), jwt.reverifyTtlSeconds());
    }

    private Session issue(User u, UUID familyId, String userAgent) {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        String ua = userAgent == null ? null : userAgent.substring(0, Math.min(userAgent.length(), 255));
        refreshTokens.save(new RefreshToken(u.getId(), familyId, sha256(raw), Instant.now().plus(refreshTtl), ua));
        UserResponse user = UserResponse.from(u);
        String access = jwt.issue(u.getId(), user.roles());
        return new Session(new AuthResponse(access, "Bearer", jwt.accessTtlSeconds(), user), raw, refreshTtl);
    }

    private static ApiException emailTaken() {
        return new ApiException(HttpStatus.CONFLICT, "EMAIL_TAKEN", "An account with this email already exists. Try signing in.");
    }

    private static ApiException sessionExpired() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "SESSION_EXPIRED", "Your session has ended. Please sign in again.");
    }

    static String sha256(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
