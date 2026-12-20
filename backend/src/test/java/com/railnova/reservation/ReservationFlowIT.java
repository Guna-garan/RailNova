package com.railnova.reservation;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jayway.jsonpath.JsonPath;
import com.railnova.search.SearchService;
import java.time.LocalDate;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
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

/** Needs Docker. Covers the reserved-booking API end to end, including ownership checks (IDOR). */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class ReservationFlowIT {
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
    @Autowired ReservationService reservations;

    private static final String PASSWORD = "Sleeper2024ok";

    private static String day(int n) { return LocalDate.now(SearchService.IST).plusDays(n).toString(); }

    private static String read(MvcResult r, String path) throws Exception {
        Object v = JsonPath.read(r.getResponse().getContentAsString(), path);
        return String.valueOf(v);
    }

    private String token(String email) throws Exception {
        mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"fullName\":\"Test Passenger\",\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}")).andExpect(status().isCreated());
        MvcResult login = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}")).andReturn();
        return read(login, "$.accessToken");
    }

    private String scheduleId(int inDays) throws Exception {
        MvcResult r = mvc.perform(get("/api/v1/trains/search").param("from", "MS").param("to", "MDU").param("date", day(inDays))).andReturn();
        return read(r, "$.results[0].scheduleId");
    }

    private int availableSl(int inDays) throws Exception {
        MvcResult r = mvc.perform(get("/api/v1/trains/search").param("from", "MS").param("to", "MDU").param("date", day(inDays))).andReturn();
        List<Integer> seats = JsonPath.read(r.getResponse().getContentAsString(), "$.results[0].classes[?(@.code=='SL')].availableSeats");
        return seats.get(0);
    }

    private MockHttpServletRequestBuilder hold(String token, String key, String schedule, int seats) {
        return post("/api/v1/reservations/holds").header("Authorization", "Bearer " + token).header("Idempotency-Key", key)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"scheduleId\":\"" + schedule + "\",\"travelClass\":\"SL\",\"seatCount\":" + seats + ",\"from\":\"MS\",\"to\":\"MDU\"}");
    }

    private static String passengers(int n) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < n; i++) {
            if (i > 0) sb.append(',');
            sb.append("{\"fullName\":\"Passenger ").append(i + 1).append("\",\"age\":").append(30 + i).append(",\"gender\":\"F\",\"berthPreference\":\"LOWER\"}");
        }
        return sb.append(']').toString();
    }

    private MockHttpServletRequestBuilder book(String token, String key, String holdId, int passengerCount) {
        return post("/api/v1/reservations").header("Authorization", "Bearer " + token).header("Idempotency-Key", key)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"holdId\":\"" + holdId + "\",\"passengers\":" + passengers(passengerCount) + "}");
    }

    @Test
    void holdBookCancelFlowWithOwnershipChecks() throws Exception {
        String a = token("owner1@example.com"), b = token("other1@example.com");
        String schedule = scheduleId(3);
        int before = availableSl(3);

        mvc.perform(post("/api/v1/reservations/holds").contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isUnauthorized());

        MvcResult held = mvc.perform(hold(a, "hold-key-0001", schedule, 2))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.seatCount").value(2)).andExpect(jsonPath("$.status").value("ACTIVE"))
            .andExpect(jsonPath("$.fare.total", greaterThan(0.0))).andExpect(jsonPath("$.dataSource", containsString("Prototype"))).andReturn();
        String holdId = read(held, "$.id");

        // The same key returns the same hold and takes no extra seats.
        MvcResult again = mvc.perform(hold(a, "hold-key-0001", schedule, 2)).andExpect(status().isCreated()).andReturn();
        assertEquals(holdId, read(again, "$.id"));
        assertEquals(before - 2, availableSl(3));

        MvcResult booked = mvc.perform(book(a, "book-key-0001", holdId, 2))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("PAYMENT_PENDING")).andExpect(jsonPath("$.statusLabel").value("Awaiting payment"))
            .andExpect(jsonPath("$.reference", startsWith("RN-DEMO-"))).andExpect(jsonPath("$.mode").value("PROTOTYPE"))
            .andExpect(jsonPath("$.passengers", hasSize(2))).andExpect(jsonPath("$.passengers[0].seatStatus").value("PENDING"))
            .andExpect(jsonPath("$.passengers[0].seatNumber").doesNotExist()).andReturn();
        String bookingId = read(booked, "$.id");
        assertEquals(bookingId, read(mvc.perform(book(a, "book-key-0001", holdId, 2)).andReturn(), "$.id"));

        // Another passenger can see none of it, and the answer does not reveal that it exists.
        mvc.perform(get("/api/v1/reservations/" + bookingId).header("Authorization", "Bearer " + b)).andExpect(status().isNotFound());
        mvc.perform(post("/api/v1/reservations/" + bookingId + "/cancel").header("Authorization", "Bearer " + b)).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/reservations/holds/" + holdId).header("Authorization", "Bearer " + b)).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/reservations").header("Authorization", "Bearer " + b)).andExpect(status().isOk()).andExpect(jsonPath("$.total").value(0));
        mvc.perform(get("/api/v1/reservations").header("Authorization", "Bearer " + a)).andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1));

        // One live booking per hold.
        mvc.perform(book(a, "book-key-0002", holdId, 2)).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("HOLD_IN_USE"));

        mvc.perform(post("/api/v1/reservations/" + bookingId + "/cancel").header("Authorization", "Bearer " + a))
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CANCELLED"));
        assertEquals(before, availableSl(3));
    }

    @Test
    void wrongPassengerCountAndBadInputGetPlainMessages() throws Exception {
        String a = token("owner2@example.com");
        String schedule = scheduleId(4);
        String holdId = read(mvc.perform(hold(a, "hold-key-0002", schedule, 2)).andReturn(), "$.id");
        mvc.perform(book(a, "book-key-0003", holdId, 1)).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("PASSENGER_COUNT"));
        mvc.perform(hold(a, "hold-key-0003", schedule, 7)).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
        mvc.perform(post("/api/v1/reservations/holds").header("Authorization", "Bearer " + a).contentType(MediaType.APPLICATION_JSON)
                .content("{\"scheduleId\":\"" + schedule + "\",\"travelClass\":\"SL\",\"seatCount\":1,\"from\":\"MS\",\"to\":\"MDU\"}"))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("BAD_IDEMPOTENCY_KEY"));
        mvc.perform(post("/api/v1/reservations").header("Authorization", "Bearer " + a).header("Idempotency-Key", "book-key-0004")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"holdId\":\"" + holdId + "\",\"passengers\":[{\"fullName\":\"\",\"age\":30,\"gender\":\"F\"},{\"fullName\":\"B\",\"age\":30,\"gender\":\"F\"}]}"))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.fieldErrors['passengers[0].fullName']").exists());
        mvc.perform(hold(a, "hold-key-0004", UUID.randomUUID().toString(), 1)).andExpect(status().isNotFound());
    }

    @Test
    void aPassengerCannotHoldSeatsWithoutLimit() throws Exception {
        String a = token("owner3@example.com");
        String schedule = scheduleId(5);
        for (int i = 1; i <= 3; i++) mvc.perform(hold(a, "hold-limit-000" + i, schedule, 1)).andExpect(status().isCreated());
        mvc.perform(hold(a, "hold-limit-0004", schedule, 1)).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("TOO_MANY_HOLDS"));
    }

    @Test
    void expiredHoldsFreeTheSeatsAndFailUnpaidBookings() throws Exception {
        String a = token("owner4@example.com");
        String schedule = scheduleId(6);
        int before = availableSl(6);
        String holdId = read(mvc.perform(hold(a, "hold-key-0006", schedule, 1)).andReturn(), "$.id");
        String bookingId = read(mvc.perform(book(a, "book-key-0006", holdId, 1)).andReturn(), "$.id");
        assertEquals(before - 1, availableSl(6));

        jdbc.update("update seat_holds set expires_at = now() - interval '1 minute' where id = ?::uuid", holdId);
        assertEquals(before, availableSl(6));
        mvc.perform(get("/api/v1/reservations/" + bookingId).header("Authorization", "Bearer " + a))
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("FAILED")).andExpect(jsonPath("$.statusLabel").value("Failed"));

        String second = read(mvc.perform(hold(a, "hold-key-0007", schedule, 1)).andReturn(), "$.id");
        jdbc.update("update seat_holds set expires_at = now() - interval '1 minute' where id = ?::uuid", second);
        mvc.perform(book(a, "book-key-0007", second, 1)).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("HOLD_EXPIRED"));
    }

    @Test
    void confirmedBookingsGetUniqueSeats() throws Exception {
        String a = token("owner5@example.com");
        String schedule = scheduleId(7);
        int before = availableSl(7);
        String holdId = read(mvc.perform(hold(a, "hold-key-0008", schedule, 2)).andReturn(), "$.id");
        String bookingId = read(mvc.perform(book(a, "book-key-0008", holdId, 2)).andReturn(), "$.id");

        reservations.confirmAfterPayment(UUID.fromString(bookingId));
        reservations.confirmAfterPayment(UUID.fromString(bookingId)); // repeating is harmless

        mvc.perform(get("/api/v1/reservations/" + bookingId).header("Authorization", "Bearer " + a))
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CONFIRMED"))
            .andExpect(jsonPath("$.passengers[0].seatStatus").value("ALLOCATED")).andExpect(jsonPath("$.passengers[0].seatNumber").value(1))
            .andExpect(jsonPath("$.passengers[1].seatNumber").value(2));
        assertEquals(before - 2, availableSl(7));
    }
}
