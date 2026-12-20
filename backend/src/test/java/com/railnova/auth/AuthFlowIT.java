package com.railnova.auth;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import jakarta.servlet.http.Cookie;
import java.util.Base64;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/** Needs Docker. Runs the real schema migrations against PostgreSQL. */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class AuthFlowIT {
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

    private static final String PASSWORD = "Sleeper2024ok";

    private void register(String email) throws Exception {
        mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"fullName\":\"Test Passenger\",\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
            .andExpect(status().isCreated());
    }

    private MvcResult login(String email, String password) throws Exception {
        return mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}")).andReturn();
    }

    private static String json(MvcResult r, String field) throws Exception {
        return com.jayway.jsonpath.JsonPath.read(r.getResponse().getContentAsString(), "$." + field);
    }

    @Test
    void registerLoginAndReadOwnProfile() throws Exception {
        register("a1@example.com");
        MvcResult res = login("a1@example.com", PASSWORD);
        org.junit.jupiter.api.Assertions.assertEquals(200, res.getResponse().getStatus());
        String token = json(res, "accessToken");
        mvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.email").value("a1@example.com"));
    }

    @Test
    void duplicateEmailIsRejected() throws Exception {
        register("dup@example.com");
        mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"fullName\":\"X\",\"email\":\"DUP@example.com\",\"password\":\"" + PASSWORD + "\"}"))
            .andExpect(status().isConflict());
    }

    @Test
    void wrongPasswordGivesGenericMessage() throws Exception {
        register("b1@example.com");
        mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"b1@example.com\",\"password\":\"WrongPass123\"}"))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.message").value("Email or password is incorrect."));
    }

    @Test
    void protectedEndpointsRequireSignIn() throws Exception {
        mvc.perform(get("/api/v1/users/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void passengerCannotReachAdminEndpoints() throws Exception {
        register("c1@example.com");
        String token = json(login("c1@example.com", PASSWORD), "accessToken");
        mvc.perform(get("/api/v1/admin/users").header("Authorization", "Bearer " + token)).andExpect(status().isForbidden());
    }

    @Test
    void refreshRotatesAndReuseKillsTheSession() throws Exception {
        register("d1@example.com");
        String first = login("d1@example.com", PASSWORD).getResponse().getCookie("rn_refresh").getValue();

        MvcResult rotated = mvc.perform(post("/api/v1/auth/refresh").cookie(new Cookie("rn_refresh", first))).andReturn();
        org.junit.jupiter.api.Assertions.assertEquals(200, rotated.getResponse().getStatus());
        String second = rotated.getResponse().getCookie("rn_refresh").getValue();
        org.junit.jupiter.api.Assertions.assertNotEquals(first, second);

        // Replaying the old token is treated as theft: it fails and the newer token is revoked too.
        mvc.perform(post("/api/v1/auth/refresh").cookie(new Cookie("rn_refresh", first))).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/auth/refresh").cookie(new Cookie("rn_refresh", second))).andExpect(status().isUnauthorized());
    }

    @Test
    void weakPasswordIsRejectedWithFieldMessage() throws Exception {
        mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"fullName\":\"X\",\"email\":\"w@example.com\",\"password\":\"short\"}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.fieldErrors.password", containsString("10")));
    }
}
