package com.railnova.ticketing;

import com.railnova.common.Refs;
import com.railnova.exception.ApiException;
import com.railnova.reservation.ReservationService;
import com.railnova.search.SearchService;
import com.railnova.ticketing.TicketingModels.TicketResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZonedDateTime;
import java.util.HexFormat;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Issues digital tickets once a booking is confirmed, and shows them to their owner. */
@Service
public class TicketService {
    private final JdbcTemplate jdbc;
    private final FareConfig fares;
    private final ReservationService reservations;
    private final byte[] signingKey;

    public TicketService(JdbcTemplate jdbc, FareConfig fares, ReservationService reservations, @Value("${railnova.jwt.secret}") String secret) {
        this.jdbc = jdbc;
        this.fares = fares;
        this.reservations = reservations;
        try {
            // A separate key derived from the server secret, so QR signatures are not interchangeable with login tokens.
            this.signingKey = MessageDigest.getInstance("SHA-256").digest(("railnova-ticket:" + secret).getBytes(StandardCharsets.UTF_8));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Creates the ticket for a confirmed booking. Safe to call twice. */
    @Transactional
    public void issue(UUID bookingId) {
        var b = jdbc.query("""
            select b.booking_type, b.journey_kind, s.run_date, tt.day_offset as to_day, tt.arrival_time
            from bookings b
            left join schedules s on s.id = b.schedule_id
            left join route_stations tt on tt.route_id = s.route_id and tt.station_id = b.to_station_id
            where b.id = ? and b.status = 'CONFIRMED'
            """, (rs, i) -> new Object[] {rs.getString("booking_type"), rs.getString("journey_kind"), rs.getObject("run_date", LocalDate.class),
                rs.getInt("to_day"), rs.getObject("arrival_time", LocalTime.class)}, bookingId).stream().findFirst().orElse(null);
        if (b == null) return;

        Instant from = Instant.now(), until;
        String type = (String) b[0];
        if ("RESERVED".equals(type)) {
            LocalDate date = ((LocalDate) b[2]).plusDays((Integer) b[3]);
            LocalTime time = b[4] == null ? LocalTime.MAX : (LocalTime) b[4];
            until = ZonedDateTime.of(date, time, SearchService.IST).toInstant();
        } else if ("UNRESERVED".equals(type)) {
            until = from.plusSeconds(3600L * fares.getInt("RETURN".equals(b[1]) ? "UNRESERVED_RETURN_VALIDITY_HOURS" : "UNRESERVED_VALIDITY_HOURS"));
        } else {
            until = from.plusSeconds(3600L * fares.getInt("PLATFORM_VALIDITY_HOURS"));
        }

        String number = Refs.ticket();
        jdbc.update("""
            insert into tickets (booking_id, ticket_number, qr_payload, valid_from, valid_until)
            values (?, ?, ?, ?, ?) on conflict (booking_id) do nothing
            """, bookingId, number, qrPayload(number, until), java.sql.Timestamp.from(from), java.sql.Timestamp.from(until));
    }

    @Transactional(readOnly = true)
    public TicketResponse get(UUID userId, UUID bookingId) {
        var t = jdbc.query("""
            select t.ticket_number, t.qr_payload, t.valid_from, t.valid_until, t.issued_at
            from tickets t join bookings b on b.id = t.booking_id where t.booking_id = ? and b.user_id = ?
            """, (rs, i) -> new Object[] {rs.getString(1), rs.getString(2), rs.getObject(3, OffsetDateTime.class).toInstant(),
                rs.getObject(4, OffsetDateTime.class).toInstant(), rs.getObject(5, OffsetDateTime.class).toInstant()}, bookingId, userId)
            .stream().findFirst().orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TICKET_NOT_FOUND",
                "Your ticket is not ready yet. A ticket is issued once payment is confirmed."));
        Instant validFrom = (Instant) t[2], validUntil = (Instant) t[3], now = Instant.now();
        String state = now.isBefore(validFrom) ? "NOT_YET" : now.isAfter(validUntil) ? "EXPIRED" : "VALID";
        String label = switch (state) { case "NOT_YET" -> "Not valid yet"; case "EXPIRED" -> "Expired"; default -> "Valid"; };
        String number = (String) t[0];
        return new TicketResponse(number, (String) t[1],
                "QR code for ticket " + number + ". Station staff can scan it. Every detail in it is also written out in words on this page.",
                validFrom, validUntil, state, label, (Instant) t[4], reservations.bookingView(bookingId, userId));
    }

    /** RN1.ticketNumber.expiryEpochSeconds.signature. The signature stops anyone inventing a ticket that looks genuine. */
    String qrPayload(String number, Instant validUntil) {
        String body = number + "." + validUntil.getEpochSecond();
        return "RN1." + body + "." + sign(body);
    }

    private String sign(String body) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(signingKey, "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(body.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
