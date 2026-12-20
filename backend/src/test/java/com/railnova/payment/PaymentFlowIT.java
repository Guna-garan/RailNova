package com.railnova.payment;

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

/** Needs Docker. Payments, tickets and refunds, including lost callbacks, duplicates and late payments. */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class PaymentFlowIT {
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
    @Autowired WebhookSigner signer;

    private static final String PASSWORD = "Sleeper2024ok";
    private int keyCounter = 0;

    private static String day(int n) { return LocalDate.now(SearchService.IST).plusDays(n).toString(); }
    private String key(String prefix) { return prefix + "-" + System.nanoTime() + "-" + (keyCounter++); }
    private static String read(MvcResult r, String path) throws Exception { return String.valueOf(JsonPath.read(r.getResponse().getContentAsString(), path)); }

    private String token(String email) throws Exception {
        mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"fullName\":\"Test Passenger\",\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}")).andExpect(status().isCreated());
        return read(mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}")).andReturn(), "$.accessToken");
    }

    private MockHttpServletRequestBuilder auth(MockHttpServletRequestBuilder b, String token) { return b.header("Authorization", "Bearer " + token); }

    /** Holds and books seats in the Sleeper class and returns the booking id. */
    private String reservedBooking(String token, int inDays, int seats) throws Exception {
        String schedule = read(mvc.perform(get("/api/v1/trains/search").param("from", "MS").param("to", "MDU").param("date", day(inDays))).andReturn(), "$.results[0].scheduleId");
        String hold = read(mvc.perform(auth(post("/api/v1/reservations/holds"), token).header("Idempotency-Key", key("hold")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"scheduleId\":\"" + schedule + "\",\"travelClass\":\"SL\",\"seatCount\":" + seats + ",\"from\":\"MS\",\"to\":\"MDU\"}")).andReturn(), "$.id");
        StringBuilder ps = new StringBuilder("[");
        for (int i = 0; i < seats; i++) ps.append(i > 0 ? "," : "").append("{\"fullName\":\"Passenger ").append(i + 1).append("\",\"age\":30,\"gender\":\"F\",\"berthPreference\":\"NONE\"}");
        ps.append("]");
        return read(mvc.perform(auth(post("/api/v1/reservations"), token).header("Idempotency-Key", key("book")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"holdId\":\"" + hold + "\",\"passengers\":" + ps + "}")).andExpect(status().isCreated()).andReturn(), "$.id");
    }

    private MvcResult startPayment(String token, String bookingId, String key) throws Exception {
        return mvc.perform(auth(post("/api/v1/payments"), token).header("Idempotency-Key", key).contentType(MediaType.APPLICATION_JSON)
                .content("{\"bookingId\":\"" + bookingId + "\"}")).andReturn();
    }

    private String pay(String token, String bookingId) throws Exception {
        MvcResult r = startPayment(token, bookingId, key("pay"));
        assertEquals(201, r.getResponse().getStatus());
        return read(r, "$.id");
    }

    private void complete(String token, String paymentId, String outcome) throws Exception {
        mvc.perform(auth(post("/api/v1/payments/" + paymentId + "/sandbox-complete"), token).contentType(MediaType.APPLICATION_JSON)
                .content("{\"outcome\":\"" + outcome + "\"}")).andExpect(status().isOk());
    }

    private String bookingStatus(String token, String bookingId) throws Exception {
        return read(mvc.perform(auth(get("/api/v1/reservations/" + bookingId), token)).andReturn(), "$.status");
    }

    private int availableSl(int inDays) throws Exception {
        MvcResult r = mvc.perform(get("/api/v1/trains/search").param("from", "MS").param("to", "MDU").param("date", day(inDays))).andReturn();
        List<Integer> seats = JsonPath.read(r.getResponse().getContentAsString(), "$.results[0].classes[?(@.code=='SL')].availableSeats");
        return seats.get(0);
    }

    @Test
    void reservedBookingIsPaidThenConfirmedAndTicketed() throws Exception {
        String a = token("pay-a@example.com"), b = token("pay-b@example.com");
        String bookingId = reservedBooking(a, 8, 2);

        mvc.perform(auth(get("/api/v1/payments/by-booking/" + bookingId), a)).andExpect(status().isNotFound());
        String payKey = key("pay");
        MvcResult first = startPayment(a, bookingId, payKey);
        assertEquals(201, first.getResponse().getStatus());
        String paymentId = read(first, "$.id");
        assertEquals("PENDING", read(first, "$.status"));
        assertEquals("SANDBOX", read(first, "$.mode"));
        assertEquals(paymentId, read(startPayment(a, bookingId, payKey), "$.id"));                    // same key, same payment
        mvc.perform(auth(post("/api/v1/payments"), a).header("Idempotency-Key", key("pay")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"bookingId\":\"" + bookingId + "\"}")).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("PAYMENT_IN_PROGRESS"));

        // Nobody else can see or settle it.
        mvc.perform(auth(get("/api/v1/payments/" + paymentId), b)).andExpect(status().isNotFound());
        mvc.perform(auth(post("/api/v1/payments/" + paymentId + "/sandbox-complete"), b).contentType(MediaType.APPLICATION_JSON).content("{\"outcome\":\"SUCCESS\"}")).andExpect(status().isNotFound());
        mvc.perform(auth(get("/api/v1/tickets/" + bookingId), b)).andExpect(status().isNotFound());

        // A failed payment leaves the booking waiting, and the passenger can try again.
        complete(a, paymentId, "FAILURE");
        mvc.perform(auth(get("/api/v1/payments/" + paymentId), a)).andExpect(jsonPath("$.status").value("FAILED"))
            .andExpect(jsonPath("$.message", containsString("not been charged")));
        assertEquals("PAYMENT_PENDING", bookingStatus(a, bookingId));
        mvc.perform(auth(get("/api/v1/tickets/" + bookingId), a)).andExpect(status().isNotFound());

        String second = pay(a, bookingId);
        complete(a, second, "SUCCESS");
        mvc.perform(auth(get("/api/v1/payments/" + second), a)).andExpect(jsonPath("$.status").value("SUCCEEDED"));
        mvc.perform(auth(get("/api/v1/reservations/" + bookingId), a)).andExpect(jsonPath("$.status").value("CONFIRMED"))
            .andExpect(jsonPath("$.passengers[0].seatNumber").value(1)).andExpect(jsonPath("$.passengers[1].seatNumber").value(2));
        mvc.perform(auth(get("/api/v1/tickets/" + bookingId), a)).andExpect(status().isOk())
            .andExpect(jsonPath("$.ticketNumber", startsWith("RN-T-"))).andExpect(jsonPath("$.qrPayload", startsWith("RN1.")))
            .andExpect(jsonPath("$.validity").value("VALID")).andExpect(jsonPath("$.booking.passengers", hasSize(2)));
        startPayment(a, bookingId, key("pay"));
        mvc.perform(auth(post("/api/v1/payments"), a).header("Idempotency-Key", key("pay")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"bookingId\":\"" + bookingId + "\"}")).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("ALREADY_PAID"));
    }

    @Test
    void callbacksAreSignedMatchedAndProcessedOnce() throws Exception {
        String a = token("hook-a@example.com");
        String bookingId = reservedBooking(a, 9, 1);
        MvcResult p = startPayment(a, bookingId, key("pay"));
        String ref = read(p, "$.providerReference"), amount = read(p, "$.amount"), id = read(p, "$.id");
        String body = "{\"eventId\":\"evt_dup_1\",\"type\":\"payment.succeeded\",\"providerReference\":\"" + ref + "\",\"amount\":" + amount + ",\"currency\":\"INR\"}";

        mvc.perform(post("/api/v1/payments/webhook").contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/payments/webhook").header("X-RailNova-Signature", "deadbeef").contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isUnauthorized());

        String wrong = body.replace("\"amount\":" + amount, "\"amount\":1.00").replace("evt_dup_1", "evt_wrong_1");
        mvc.perform(post("/api/v1/payments/webhook").header("X-RailNova-Signature", signer.sign(wrong)).contentType(MediaType.APPLICATION_JSON).content(wrong))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("AMOUNT_MISMATCH"));
        mvc.perform(auth(get("/api/v1/payments/" + id), a)).andExpect(jsonPath("$.status").value("PENDING"));

        mvc.perform(post("/api/v1/payments/webhook").header("X-RailNova-Signature", signer.sign(body)).contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isOk()).andExpect(jsonPath("$.result").value("APPLIED"));
        mvc.perform(post("/api/v1/payments/webhook").header("X-RailNova-Signature", signer.sign(body)).contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isOk()).andExpect(jsonPath("$.result").value("DUPLICATE"));
        assertEquals(1, jdbc.queryForObject("select count(*) from payment_events where provider_event_id = 'evt_dup_1'", Integer.class));
        assertEquals("CONFIRMED", bookingStatus(a, bookingId));
        assertEquals(1, jdbc.queryForObject("select count(*) from tickets where booking_id = ?::uuid", Integer.class, bookingId));
    }

    @Test
    void aLostCallbackIsResolvedByAskingTheGateway() throws Exception {
        String a = token("lost-a@example.com");
        String bookingId = reservedBooking(a, 10, 1);
        String paymentId = pay(a, bookingId);
        complete(a, paymentId, "NO_CALLBACK");
        mvc.perform(auth(get("/api/v1/payments/" + paymentId), a)).andExpect(jsonPath("$.status").value("PENDING"));
        assertEquals("PAYMENT_PENDING", bookingStatus(a, bookingId));

        mvc.perform(auth(post("/api/v1/payments/" + paymentId + "/verify"), a)).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("SUCCEEDED"));
        assertEquals("CONFIRMED", bookingStatus(a, bookingId));
    }

    @Test
    void aPaymentThatArrivesAfterTheSeatsWereReleasedIsRefunded() throws Exception {
        String a = token("late-a@example.com");
        int before = availableSl(11);
        String bookingId = reservedBooking(a, 11, 2);
        String paymentId = pay(a, bookingId);
        jdbc.update("update seat_holds set status = 'EXPIRED' where id = (select hold_id from bookings where id = ?::uuid)", bookingId);

        complete(a, paymentId, "SUCCESS");
        mvc.perform(auth(get("/api/v1/reservations/" + bookingId), a)).andExpect(jsonPath("$.status").value("REFUNDED")).andExpect(jsonPath("$.statusLabel").value("Refunded"));
        mvc.perform(auth(get("/api/v1/payments/" + paymentId), a)).andExpect(jsonPath("$.status").value("REFUNDED"));
        mvc.perform(auth(get("/api/v1/tickets/" + bookingId), a)).andExpect(status().isNotFound());
        assertEquals(before, availableSl(11));
    }

    @Test
    void cancellingAConfirmedBookingFreesSeatsAndRefundsTheBalance() throws Exception {
        String a = token("cancel-a@example.com");
        int before = availableSl(12);
        String bookingId = reservedBooking(a, 12, 2);
        complete(a, pay(a, bookingId), "SUCCESS");
        assertEquals(before - 2, availableSl(12));

        MvcResult view = mvc.perform(auth(get("/api/v1/reservations/" + bookingId), a)).andExpect(jsonPath("$.status").value("CONFIRMED")).andReturn();
        double total = Double.parseDouble(read(view, "$.fare.total")), refund = Double.parseDouble(read(view, "$.refundIfCancelled"));
        assertEquals(total * 0.9, refund, 0.01);

        mvc.perform(auth(post("/api/v1/reservations/" + bookingId + "/cancel"), a)).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("REFUNDED"));
        assertEquals(before, availableSl(12));
        Double refunded = jdbc.queryForObject("select r.amount::float8 from refunds r join cancellations c on c.id = r.cancellation_id where c.booking_id = ?::uuid", Double.class, bookingId);
        assertEquals(refund, refunded, 0.01);
    }

    @Test
    void unreservedAndPlatformTicketsAreQuotedPaidAndTicketed() throws Exception {
        String a = token("simple-a@example.com");
        mvc.perform(auth(post("/api/v1/unreserved/quote"), a).contentType(MediaType.APPLICATION_JSON)
                .content("{\"from\":\"MS\",\"to\":\"MDU\",\"journeyKind\":\"SINGLE\",\"category\":\"ORDINARY\",\"passengers\":2}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.fare.total").value(198.0)).andExpect(jsonPath("$.validity", containsString("24 hours")))
            .andExpect(jsonPath("$.dataSource", containsString("Prototype")));

        MvcResult u = mvc.perform(auth(post("/api/v1/unreserved/bookings"), a).header("Idempotency-Key", key("unres")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"from\":\"MS\",\"to\":\"MDU\",\"journeyKind\":\"RETURN\",\"category\":\"EXPRESS\",\"passengers\":1}"))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.bookingType").value("UNRESERVED")).andExpect(jsonPath("$.status").value("PAYMENT_PENDING")).andReturn();
        String unreservedId = read(u, "$.id");
        complete(a, pay(a, unreservedId), "SUCCESS");
        mvc.perform(auth(get("/api/v1/tickets/" + unreservedId), a)).andExpect(status().isOk()).andExpect(jsonPath("$.booking.title").value("Unreserved ticket"));
        mvc.perform(auth(post("/api/v1/reservations/" + unreservedId + "/cancel"), a)).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("NOT_REFUNDABLE"));

        String platformId = read(mvc.perform(auth(post("/api/v1/platform/bookings"), a).header("Idempotency-Key", key("plat")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"station\":\"MDU\",\"tickets\":2}")).andExpect(status().isCreated()).andExpect(jsonPath("$.fare.total").value(20.0)).andReturn(), "$.id");
        complete(a, pay(a, platformId), "SUCCESS");
        mvc.perform(auth(get("/api/v1/tickets/" + platformId), a)).andExpect(jsonPath("$.booking.bookingType").value("PLATFORM")).andExpect(jsonPath("$.validity").value("VALID"));

        mvc.perform(auth(post("/api/v1/platform/quote"), a).contentType(MediaType.APPLICATION_JSON).content("{\"station\":\"MDU\",\"tickets\":5}"))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
        mvc.perform(auth(post("/api/v1/unreserved/quote"), a).contentType(MediaType.APPLICATION_JSON)
                .content("{\"from\":\"MS\",\"to\":\"MS\",\"journeyKind\":\"SINGLE\",\"category\":\"ORDINARY\",\"passengers\":1}"))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("SAME_STATION"));
    }
}
