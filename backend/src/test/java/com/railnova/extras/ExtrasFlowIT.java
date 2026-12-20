package com.railnova.extras;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jayway.jsonpath.JsonPath;
import com.railnova.search.SearchService;
import java.time.LocalDate;
import java.util.Base64;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/** Needs Docker. FastPass and Tatkal, tracking, notifications and the administration area. */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class ExtrasFlowIT {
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
    private int n = 0;

    private static String day(int d) { return LocalDate.now(SearchService.IST).plusDays(d).toString(); }
    private String key(String p) { return p + "-" + System.nanoTime() + "-" + (n++); }
    private static String read(MvcResult r, String path) throws Exception { return String.valueOf(JsonPath.read(r.getResponse().getContentAsString(), path)); }
    private MockHttpServletRequestBuilder as(MockHttpServletRequestBuilder b, String token) { return b.header("Authorization", "Bearer " + token); }

    private String register(String email) throws Exception {
        mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"fullName\":\"Test Passenger\",\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}")).andExpect(status().isCreated());
        return login(email);
    }

    private String login(String email) throws Exception {
        return read(mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}")).andReturn(), "$.accessToken");
    }

    private String scheduleId(int days, String from, String to) throws Exception {
        return read(mvc.perform(get("/api/v1/trains/search").param("from", from).param("to", to).param("date", day(days))).andReturn(), "$.results[0].scheduleId");
    }

    private static final String PASSENGER = "{\"fullName\":\"Asha Raman\",\"age\":34,\"gender\":\"F\",\"berthPreference\":\"LOWER\"}";

    // ---- FastPass and Tatkal ------------------------------------------------------------------

    @Test
    void tatkalNeedsAFreshPasswordAndTheOpeningTime() throws Exception {
        String token = register("fast1@example.com");
        String schedule = scheduleId(30, "MS", "MDU");

        MvcResult plan = mvc.perform(as(post("/api/v1/fastpass"), token).contentType(MediaType.APPLICATION_JSON)
                .content("{\"scheduleId\":\"" + schedule + "\",\"travelClass\":\"SL\",\"from\":\"MS\",\"to\":\"MDU\",\"passengers\":[" + PASSENGER + "],\"paymentReady\":true}"))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("WAITING")).andExpect(jsonPath("$.estimate.tatkalCharge", greaterThan(0.0)))
            .andExpect(jsonPath("$.checklist", hasSize(4))).andExpect(jsonPath("$.note", containsString("does not skip"))).andReturn();
        String planId = read(plan, "$.id");

        // The plan belongs to its owner.
        String other = register("fast2@example.com");
        mvc.perform(as(get("/api/v1/fastpass/" + planId), other)).andExpect(status().isNotFound());
        mvc.perform(as(get("/api/v1/fastpass"), other)).andExpect(jsonPath("$", hasSize(0)));

        String hold = "{\"scheduleId\":\"" + schedule + "\",\"travelClass\":\"SL\",\"seatCount\":1,\"from\":\"MS\",\"to\":\"MDU\",\"quota\":\"TATKAL\"}";
        mvc.perform(as(post("/api/v1/reservations/holds"), token).header("Idempotency-Key", key("tk")).contentType(MediaType.APPLICATION_JSON).content(hold))
            .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("REVERIFY_REQUIRED"));

        mvc.perform(as(post("/api/v1/auth/reverify"), token).contentType(MediaType.APPLICATION_JSON).content("{\"password\":\"WrongPass123\"}"))
            .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("BAD_PASSWORD"));
        String proof = read(mvc.perform(as(post("/api/v1/auth/reverify"), token).contentType(MediaType.APPLICATION_JSON).content("{\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk()).andReturn(), "$.reverifyToken");

        // Right password, but the booking window for a journey 30 days away has not opened.
        mvc.perform(as(post("/api/v1/reservations/holds"), token).header("Idempotency-Key", key("tk")).contentType(MediaType.APPLICATION_JSON)
                .content(hold.replace("}", ",\"reverifyToken\":\"" + proof + "\"}")))
            .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("TATKAL_NOT_OPEN"));

        // A re-verification proof is not a login token.
        mvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer " + proof)).andExpect(status().isUnauthorized());
        // Nor can someone else's proof be used.
        String otherProof = read(mvc.perform(as(post("/api/v1/auth/reverify"), other).contentType(MediaType.APPLICATION_JSON).content("{\"password\":\"" + PASSWORD + "\"}")).andReturn(), "$.reverifyToken");
        mvc.perform(as(post("/api/v1/reservations/holds"), token).header("Idempotency-Key", key("tk")).contentType(MediaType.APPLICATION_JSON)
                .content(hold.replace("}", ",\"reverifyToken\":\"" + otherProof + "\"}"))).andExpect(status().isForbidden());

        mvc.perform(as(delete("/api/v1/fastpass/" + planId), token)).andExpect(status().isNoContent());
        mvc.perform(as(get("/api/v1/fastpass/" + planId), token)).andExpect(status().isNotFound());
    }

    @Test
    void whenTatkalIsOpenSeatsContinueAfterTheGeneralOnesAndNotificationsFollow() throws Exception {
        jdbc.update("update fare_config set config_value = 0 where config_key in ('TATKAL_OPEN_HOUR_AC', 'TATKAL_OPEN_HOUR_NON_AC')");
        String token = register("fast3@example.com");
        String schedule = scheduleId(1, "MS", "MDU");

        mvc.perform(as(post("/api/v1/fastpass"), token).contentType(MediaType.APPLICATION_JSON)
                .content("{\"scheduleId\":\"" + schedule + "\",\"travelClass\":\"SL\",\"from\":\"MS\",\"to\":\"MDU\",\"passengers\":[" + PASSENGER + "],\"paymentReady\":true}"))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("OPEN")).andExpect(jsonPath("$.availableSeats").value(10));

        String proof = read(mvc.perform(as(post("/api/v1/auth/reverify"), token).contentType(MediaType.APPLICATION_JSON).content("{\"password\":\"" + PASSWORD + "\"}")).andReturn(), "$.reverifyToken");
        String base = "\"scheduleId\":\"" + schedule + "\",\"travelClass\":\"SL\",\"from\":\"MS\",\"to\":\"MDU\",\"quota\":\"TATKAL\",\"reverifyToken\":\"" + proof + "\"";
        mvc.perform(as(post("/api/v1/reservations/holds"), token).header("Idempotency-Key", key("tk")).contentType(MediaType.APPLICATION_JSON).content("{" + base + ",\"seatCount\":5}"))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("TATKAL_LIMIT"));

        MvcResult held = mvc.perform(as(post("/api/v1/reservations/holds"), token).header("Idempotency-Key", key("tk")).contentType(MediaType.APPLICATION_JSON)
                .content("{" + base + ",\"seatCount\":1}")).andExpect(status().isCreated()).andExpect(jsonPath("$.fare.tatkalCharge", greaterThan(0.0))).andReturn();
        String holdId = read(held, "$.id");
        assertEquals(99, jdbc.queryForObject("select seat_numbers[1] from seat_holds where id = ?::uuid", Integer.class, holdId));   // 98 general seats come first

        String bookingId = read(mvc.perform(as(post("/api/v1/reservations"), token).header("Idempotency-Key", key("bk")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"holdId\":\"" + holdId + "\",\"passengers\":[" + PASSENGER + "]}")).andExpect(status().isCreated()).andReturn(), "$.id");
        String paymentId = read(mvc.perform(as(post("/api/v1/payments"), token).header("Idempotency-Key", key("pay")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"bookingId\":\"" + bookingId + "\"}")).andExpect(status().isCreated()).andReturn(), "$.id");
        mvc.perform(as(post("/api/v1/payments/" + paymentId + "/sandbox-complete"), token).contentType(MediaType.APPLICATION_JSON).content("{\"outcome\":\"SUCCESS\"}")).andExpect(status().isOk());
        mvc.perform(as(get("/api/v1/reservations/" + bookingId), token)).andExpect(jsonPath("$.status").value("CONFIRMED"))
            .andExpect(jsonPath("$.passengers[0].seatNumber").value(99)).andExpect(jsonPath("$.fare.tatkalCharge", greaterThan(0.0)));

        // The passenger is told, once, and only they can mark it read.
        MvcResult list = mvc.perform(as(get("/api/v1/notifications"), token)).andExpect(status().isOk())
            .andExpect(jsonPath("$.items[?(@.type=='BOOKING_CONFIRMED')]", hasSize(1))).andReturn();
        List<String> noteIds = JsonPath.read(list.getResponse().getContentAsString(), "$.items[?(@.type=='BOOKING_CONFIRMED')].id");
        String noteId = noteIds.get(0);
        mvc.perform(as(get("/api/v1/notifications/count"), token)).andExpect(jsonPath("$.unread", greaterThan(0)));
        String stranger = register("fast4@example.com");
        mvc.perform(as(post("/api/v1/notifications/" + noteId + "/read"), stranger)).andExpect(status().isNotFound());
        mvc.perform(as(post("/api/v1/notifications/" + noteId + "/read"), token)).andExpect(status().isNoContent());
        mvc.perform(as(post("/api/v1/notifications/read-all"), token)).andExpect(status().isNoContent());
        mvc.perform(as(get("/api/v1/notifications/count"), token)).andExpect(jsonPath("$.unread").value(0));
    }

    // ---- tracking ---------------------------------------------------------------------------------

    @Test
    void trackingIsPublicAlwaysLabelledAsASimulationAndTellsTheStoryInWords() throws Exception {
        String trainId = read(mvc.perform(get("/api/v1/trains/lookup").param("q", "RN001")).andReturn(), "$[0].id");
        mvc.perform(get("/api/v1/tracking/trains/" + trainId)).andExpect(status().isOk())
            .andExpect(jsonPath("$.mode").value("SIMULATED")).andExpect(jsonPath("$.modeLabel").value("Simulation Mode - Not Live Railway Data"))
            .andExpect(jsonPath("$.stops", hasSize(6))).andExpect(jsonPath("$.description", not(emptyString())))
            .andExpect(jsonPath("$.status", anyOf(equalTo("NOT_STARTED"), equalTo("RUNNING"), equalTo("COMPLETED"))))
            .andExpect(jsonPath("$.stops[0].stateLabel", not(emptyString())));
        mvc.perform(get("/api/v1/tracking/trains/" + trainId + "/history")).andExpect(status().isOk());
        mvc.perform(get("/api/v1/tracking/trains/" + java.util.UUID.randomUUID())).andExpect(status().isNotFound());
    }

    // ---- administration ---------------------------------------------------------------------------

    @Test
    void onlyAdministratorsChangeThingsAndSupportCanOnlyLook() throws Exception {
        String passenger = register("plain@example.com");
        mvc.perform(as(get("/api/v1/admin/overview"), passenger)).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/admin/overview")).andExpect(status().isUnauthorized());

        register("boss@example.com");
        jdbc.update("insert into user_roles (user_id, role_id) select u.id, 2 from users u where u.email = 'boss@example.com'");
        String admin = login("boss@example.com");
        register("helper@example.com");
        jdbc.update("insert into user_roles (user_id, role_id) select u.id, 3 from users u where u.email = 'helper@example.com'");
        String support = login("helper@example.com");

        mvc.perform(as(get("/api/v1/admin/overview"), admin)).andExpect(status().isOk()).andExpect(jsonPath("$.users", greaterThan(0)));
        mvc.perform(as(get("/api/v1/admin/overview"), support)).andExpect(status().isOk());
        mvc.perform(as(get("/api/v1/admin/health"), admin)).andExpect(status().isOk()).andExpect(jsonPath("$.database").value("UP"));
        mvc.perform(as(get("/api/v1/admin/audit"), support)).andExpect(status().isOk());

        // Support can read but not change.
        mvc.perform(as(put("/api/v1/admin/fares/PLATFORM_FARE"), support).contentType(MediaType.APPLICATION_JSON).content("{\"value\":99}")).andExpect(status().isForbidden());
        mvc.perform(as(put("/api/v1/admin/fares/PLATFORM_FARE"), admin).contentType(MediaType.APPLICATION_JSON).content("{\"value\":12}")).andExpect(status().isNoContent());
        mvc.perform(as(post("/api/v1/platform/quote"), passenger).contentType(MediaType.APPLICATION_JSON).content("{\"station\":\"MDU\",\"tickets\":2}"))
            .andExpect(jsonPath("$.fare.total").value(24.0));
        mvc.perform(as(put("/api/v1/admin/fares/PLATFORM_FARE"), admin).contentType(MediaType.APPLICATION_JSON).content("{\"value\":-1}")).andExpect(status().isBadRequest());
        assertEquals(1, jdbc.queryForObject("select count(*) from audit_logs where action = 'ADMIN_FARE_CHANGED'", Integer.class));

        // An administrator cannot lock themselves out.
        String bossId = read(mvc.perform(as(get("/api/v1/users/me"), admin)).andReturn(), "$.id");
        mvc.perform(as(put("/api/v1/admin/users/" + bossId + "/enabled"), admin).contentType(MediaType.APPLICATION_JSON).content("{\"enabled\":false}")).andExpect(status().isConflict());

        // Turning off an account stops sign-in.
        String plainId = read(mvc.perform(as(get("/api/v1/users/me"), passenger)).andReturn(), "$.id");
        mvc.perform(as(put("/api/v1/admin/users/" + plainId + "/enabled"), admin).contentType(MediaType.APPLICATION_JSON).content("{\"enabled\":false}")).andExpect(status().isNoContent());
        mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"plain@example.com\",\"password\":\"" + PASSWORD + "\"}")).andExpect(status().isUnauthorized());

        // Cancelling a run removes it from search.
        String trainId = read(mvc.perform(get("/api/v1/trains/lookup").param("q", "RN001")).andReturn(), "$[0].id");
        mvc.perform(as(post("/api/v1/admin/trains/" + trainId + "/cancel-run"), admin).contentType(MediaType.APPLICATION_JSON).content("{\"date\":\"" + day(40) + "\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.bookingsAffected").value(0));
        mvc.perform(get("/api/v1/trains/search").param("from", "MS").param("to", "MDU").param("date", day(40)))
            .andExpect(jsonPath("$.results[?(@.number=='RN001')]", hasSize(0)));
    }
}
