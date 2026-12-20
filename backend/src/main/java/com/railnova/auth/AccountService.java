package com.railnova.auth;

import com.railnova.common.AuditService;
import com.railnova.exception.ApiException;
import com.railnova.mail.Mailer;
import com.railnova.user.User;
import com.railnova.user.UserRepository;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Email verification and password reset. Links are one-time, expire, and are stored only as hashes. */
@Service
public class AccountService {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final int VERIFY_HOURS = 24, RESET_MINUTES = 60;

    private final JdbcTemplate jdbc;
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final Mailer mailer;
    private final AuditService audit;
    private final String baseUrl;

    public AccountService(JdbcTemplate jdbc, UserRepository users, PasswordEncoder encoder, Mailer mailer, AuditService audit,
                          @Value("${railnova.app.base-url}") String baseUrl) {
        this.jdbc = jdbc;
        this.users = users;
        this.encoder = encoder;
        this.mailer = mailer;
        this.audit = audit;
        this.baseUrl = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
    }

    private static String newToken() {
        byte[] b = new byte[32];
        RANDOM.nextBytes(b);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }

    private static ApiException invalidLink() {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_LINK", "This link is not valid or has expired. Please ask for a new one.");
    }

    // ---- email verification -------------------------------------------------------------------

    @Transactional
    public void sendVerification(UUID userId) {
        var row = jdbc.query("select email, email_verified from users where id = ?", (rs, i) -> new Object[] {rs.getString(1), rs.getBoolean(2)}, userId)
                .stream().findFirst().orElse(null);
        if (row == null || (Boolean) row[1]) return;
        jdbc.update("update email_verification_tokens set used_at = now() where user_id = ? and used_at is null", userId);
        String token = newToken();
        jdbc.update("insert into email_verification_tokens (user_id, token_hash, expires_at) values (?, ?, now() + (? * interval '1 hour'))", userId, AuthService.sha256(token), VERIFY_HOURS);
        mailer.send((String) row[0], "Confirm your email for RailNova",
                "Hello,\n\nPlease confirm your email address by opening this link:\n\n" + baseUrl + "/verify-email?token=" + token
                + "\n\nThe link works once and expires in " + VERIFY_HOURS + " hours. If you did not create a RailNova account, you can ignore this email.\n\nRailNova");
    }

    @Transactional
    public void verifyEmail(String token) {
        UUID userId = jdbc.queryForList("""
            update email_verification_tokens set used_at = now()
            where token_hash = ? and used_at is null and expires_at > now() returning user_id
            """, UUID.class, AuthService.sha256(token == null ? "" : token)).stream().findFirst().orElseThrow(AccountService::invalidLink);
        jdbc.update("update users set email_verified = true, updated_at = now() where id = ?", userId);
        audit.record(userId, "EMAIL_VERIFIED", "user", userId.toString(), null);
    }

    // ---- password reset -----------------------------------------------------------------------

    /** Always behaves the same, so nobody can use it to find out which emails have accounts. */
    @Transactional
    public void forgotPassword(String email, String ip) {
        User u = users.findByEmailIgnoreCase(email == null ? "" : email.trim()).filter(User::isEnabled).orElse(null);
        if (u == null) return;
        jdbc.update("update password_reset_tokens set used_at = now() where user_id = ? and used_at is null", u.getId());
        String token = newToken();
        jdbc.update("insert into password_reset_tokens (user_id, token_hash, expires_at) values (?, ?, now() + (? * interval '1 minute'))", u.getId(), AuthService.sha256(token), RESET_MINUTES);
        audit.record(u.getId(), "PASSWORD_RESET_REQUESTED", "user", u.getId().toString(), ip);
        mailer.send(u.getEmail(), "Reset your RailNova password",
                "Hello,\n\nSomeone asked to reset the password for this RailNova account. To choose a new password, open this link:\n\n"
                + baseUrl + "/reset-password?token=" + token + "\n\nThe link works once and expires in " + RESET_MINUTES
                + " minutes. If this was not you, ignore this email: your password has not changed.\n\nRailNova");
    }

    @Transactional
    public void resetPassword(String token, String newPassword, String ip) {
        UUID userId = jdbc.queryForList("""
            update password_reset_tokens set used_at = now()
            where token_hash = ? and used_at is null and expires_at > now() returning user_id
            """, UUID.class, AuthService.sha256(token == null ? "" : token)).stream().findFirst().orElseThrow(AccountService::invalidLink);
        jdbc.update("update users set password_hash = ?, failed_attempts = 0, locked_until = null, updated_at = now() where id = ?", encoder.encode(newPassword), userId);
        // Everyone signed in with the old password is signed out, and any other reset links stop working.
        jdbc.update("update refresh_tokens set revoked_at = now() where user_id = ? and revoked_at is null", userId);
        jdbc.update("update password_reset_tokens set used_at = now() where user_id = ? and used_at is null", userId);
        audit.record(userId, "PASSWORD_RESET", "user", userId.toString(), ip);
    }
}
