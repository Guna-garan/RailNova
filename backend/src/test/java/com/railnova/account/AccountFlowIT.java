package com.railnova.account;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jayway.jsonpath.JsonPath;
import com.railnova.mail.Mailer;
import java.util.Base64;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/** Needs Docker. Email verification and password reset, reading the emails instead of sending them. */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@Import(AccountFlowIT.Capture.class)
class AccountFlowIT {
    record Sent(String to, String subject, String text) {}

    static final List<Sent> OUTBOX = new CopyOnWriteArrayList<>();

    @TestConfiguration
    static class Capture {
        @Bean @Primary Mailer capturingMailer() { return (to, subject, text) -> OUTBOX.add(new Sent(to, subject, text)); }
    }

    @Container
    static PostgreSQLContainer<?> pg = new PostgreSQLContainer<>("postgres:16");

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", pg::getJdbcUrl);
        r.add("spring.datasource.username", pg::getUsername);
        r.add("spring.datasource.password", pg::getPassword);
        r.add("railnova.jwt.secret", () -> Base64.getEncoder().encodeToString(new byte[48]));
        r.add("railnova.auth.rate-limit-per-minute", () -> "1000");
    }

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;

    private static final String PASSWORD = "Sleeper2024ok";

    private void register(String email) throws Exception {
        mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"fullName\":\"Test Passenger\",\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}")).andExpect(status().isCreated());
    }

    private String tokenFrom(String to, String subjectPart, String path) {
        Sent mail = OUTBOX.stream().filter(m -> m.to().equals(to) && m.subject().contains(subjectPart)).reduce((a, b) -> b).orElseThrow();
        Matcher m = Pattern.compile(Pattern.quote(path) + "\\?token=([A-Za-z0-9_-]+)").matcher(mail.text());
        assertTrue(m.find(), "the email should contain a link");
        return m.group(1);
    }

    private int login(String email, String password) throws Exception {
        return mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}")).andReturn().getResponse().getStatus();
    }

    @Test
    void emailIsVerifiedOnceWithTheLinkFromTheEmail() throws Exception {
        register("verify1@example.com");
        String token = tokenFrom("verify1@example.com", "Confirm your email", "/verify-email");
        assertFalse(jdbc.queryForObject("select email_verified from users where email = 'verify1@example.com'", Boolean.class));

        mvc.perform(post("/api/v1/auth/verify-email").contentType(MediaType.APPLICATION_JSON).content("{\"token\":\"" + token + "\"}")).andExpect(status().isNoContent());
        assertTrue(jdbc.queryForObject("select email_verified from users where email = 'verify1@example.com'", Boolean.class));

        // The link works once.
        mvc.perform(post("/api/v1/auth/verify-email").contentType(MediaType.APPLICATION_JSON).content("{\"token\":\"" + token + "\"}"))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_LINK"));
        mvc.perform(post("/api/v1/auth/verify-email").contentType(MediaType.APPLICATION_JSON).content("{\"token\":\"made-up-token\"}")).andExpect(status().isBadRequest());
    }

    @Test
    void anExpiredVerificationLinkIsRefusedAndAFreshOneCanBeRequested() throws Exception {
        register("verify2@example.com");
        String old = tokenFrom("verify2@example.com", "Confirm your email", "/verify-email");
        jdbc.update("update email_verification_tokens set expires_at = now() - interval '1 minute' where user_id = (select id from users where email = 'verify2@example.com')");
        mvc.perform(post("/api/v1/auth/verify-email").contentType(MediaType.APPLICATION_JSON).content("{\"token\":\"" + old + "\"}")).andExpect(status().isBadRequest());

        String access = JsonPath.read(mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"verify2@example.com\",\"password\":\"" + PASSWORD + "\"}")).andReturn().getResponse().getContentAsString(), "$.accessToken");
        mvc.perform(post("/api/v1/auth/resend-verification").header("Authorization", "Bearer " + access)).andExpect(status().isNoContent());
        String fresh = tokenFrom("verify2@example.com", "Confirm your email", "/verify-email");
        assertNotEquals(old, fresh);
        mvc.perform(post("/api/v1/auth/verify-email").contentType(MediaType.APPLICATION_JSON).content("{\"token\":\"" + fresh + "\"}")).andExpect(status().isNoContent());
        mvc.perform(post("/api/v1/auth/resend-verification")).andExpect(status().isUnauthorized());
    }

    @Test
    void forgottenPasswordsAreResetThroughAOneTimeLinkAndOldSessionsEnd() throws Exception {
        register("reset1@example.com");
        String access = JsonPath.read(mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"reset1@example.com\",\"password\":\"" + PASSWORD + "\"}")).andReturn().getResponse().getContentAsString(), "$.accessToken");
        assertNotNull(access);
        int before = OUTBOX.size();

        // Same answer for an account that does not exist, and no email is sent.
        mvc.perform(post("/api/v1/auth/forgot-password").contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"nobody@example.com\"}"))
            .andExpect(status().isAccepted()).andExpect(jsonPath("$.message").value("If that email has an account, we have sent a link to reset the password."));
        assertEquals(before, OUTBOX.size());

        mvc.perform(post("/api/v1/auth/forgot-password").contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"RESET1@example.com\"}"))
            .andExpect(status().isAccepted()).andExpect(jsonPath("$.message").value("If that email has an account, we have sent a link to reset the password."));
        String token = tokenFrom("reset1@example.com", "Reset your RailNova password", "/reset-password");

        // A weak new password is refused and does not use up the link.
        mvc.perform(post("/api/v1/auth/reset-password").contentType(MediaType.APPLICATION_JSON).content("{\"token\":\"" + token + "\",\"newPassword\":\"short\"}"))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.fieldErrors.newPassword").exists());

        mvc.perform(post("/api/v1/auth/reset-password").contentType(MediaType.APPLICATION_JSON).content("{\"token\":\"" + token + "\",\"newPassword\":\"BrandNewPass2025\"}"))
            .andExpect(status().isNoContent());
        assertEquals(401, login("reset1@example.com", PASSWORD));
        assertEquals(200, login("reset1@example.com", "BrandNewPass2025"));
        // The session that existed before the reset was ended: only the one created by the new sign-in is still valid.
        assertEquals(1, jdbc.queryForObject("select count(*) from refresh_tokens r join users u on u.id = r.user_id where u.email = 'reset1@example.com' and r.revoked_at is null", Integer.class));

        // The link works once.
        mvc.perform(post("/api/v1/auth/reset-password").contentType(MediaType.APPLICATION_JSON).content("{\"token\":\"" + token + "\",\"newPassword\":\"AnotherPass2025\"}"))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_LINK"));
    }

    @Test
    void aResetClearsALockedAccountAndExpiredLinksAreRefused() throws Exception {
        register("reset2@example.com");
        for (int i = 0; i < 5; i++) login("reset2@example.com", "WrongPass123");
        assertEquals(423, login("reset2@example.com", PASSWORD));

        mvc.perform(post("/api/v1/auth/forgot-password").contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"reset2@example.com\"}")).andExpect(status().isAccepted());
        String token = tokenFrom("reset2@example.com", "Reset your RailNova password", "/reset-password");
        jdbc.update("update password_reset_tokens set expires_at = now() - interval '1 minute' where user_id = (select id from users where email = 'reset2@example.com')");
        mvc.perform(post("/api/v1/auth/reset-password").contentType(MediaType.APPLICATION_JSON).content("{\"token\":\"" + token + "\",\"newPassword\":\"BrandNewPass2025\"}")).andExpect(status().isBadRequest());

        mvc.perform(post("/api/v1/auth/forgot-password").contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"reset2@example.com\"}")).andExpect(status().isAccepted());
        String fresh = tokenFrom("reset2@example.com", "Reset your RailNova password", "/reset-password");
        mvc.perform(post("/api/v1/auth/reset-password").contentType(MediaType.APPLICATION_JSON).content("{\"token\":\"" + fresh + "\",\"newPassword\":\"BrandNewPass2025\"}")).andExpect(status().isNoContent());
        assertEquals(200, login("reset2@example.com", "BrandNewPass2025"));
    }

    @Test
    void tokensAreStoredOnlyAsHashes() throws Exception {
        register("hash1@example.com");
        String token = tokenFrom("hash1@example.com", "Confirm your email", "/verify-email");
        assertEquals(0, jdbc.queryForObject("select count(*) from email_verification_tokens where token_hash = ?", Integer.class, token));
        assertEquals(1, jdbc.queryForObject("select count(*) from email_verification_tokens where length(token_hash) = 64 and user_id = (select id from users where email = 'hash1@example.com')", Integer.class));
    }
}
