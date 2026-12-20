package com.railnova.ticketing;

import com.railnova.common.AuditService;
import com.railnova.common.Refs;
import com.railnova.exception.ApiException;
import com.railnova.reservation.ReservationModels.BookingResponse;
import com.railnova.reservation.ReservationModels.Fare;
import com.railnova.reservation.ReservationService;
import com.railnova.ticketing.TicketingModels.*;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Unreserved and platform tickets. Fares and validity come from the fare rules in the database, never from the browser. */
@Service
public class TicketBookingService {
    private static final String SOURCE = "Prototype fare rules. Not official railway fares.";

    private final JdbcTemplate jdbc;
    private final FareConfig fares;
    private final ReservationService reservations;
    private final AuditService audit;

    public TicketBookingService(JdbcTemplate jdbc, FareConfig fares, ReservationService reservations, AuditService audit) {
        this.jdbc = jdbc;
        this.fares = fares;
        this.reservations = reservations;
        this.audit = audit;
    }

    private record Priced(Quote quote, UUID fromId, UUID toId, BigDecimal total, int quantity, String category, String journeyKind) {}

    // ---- quotes ----------------------------------------------------------------------------------

    public Quote quoteUnreserved(UnreservedRequest r) { return priceUnreserved(r).quote(); }

    public Quote quotePlatform(PlatformRequest r) { return pricePlatform(r).quote(); }

    private Priced priceUnreserved(UnreservedRequest r) {
        String from = r.from().toUpperCase(), to = r.to().toUpperCase();
        if (from.equals(to)) throw bad("SAME_STATION", "Choose two different stations.");
        UUID fromId = stationId(from), toId = stationId(to);
        BigDecimal distance = jdbc.queryForObject("""
            select min(tt.distance_km - f.distance_km)
            from route_stations f join route_stations tt on tt.route_id = f.route_id and tt.stop_order > f.stop_order
            where f.station_id = ? and tt.station_id = ?
            """, BigDecimal.class, fromId, toId);
        if (distance == null) throw bad("NO_ROUTE", "No train route in our sample data connects those stations.");

        BigDecimal perKm = fares.get("ORDINARY".equals(r.category()) ? "UNRESERVED_ORDINARY_PER_KM" : "UNRESERVED_EXPRESS_PER_KM");
        BigDecimal trip = distance.multiply(perKm).setScale(0, RoundingMode.HALF_UP).max(fares.get("UNRESERVED_MIN_FARE"));
        int trips = "RETURN".equals(r.journeyKind()) ? 2 : 1;
        BigDecimal perPassenger = trip.multiply(BigDecimal.valueOf(trips)).setScale(2);
        BigDecimal total = perPassenger.multiply(BigDecimal.valueOf(r.passengers()));
        int hours = fares.getInt(trips == 2 ? "UNRESERVED_RETURN_VALIDITY_HOURS" : "UNRESERVED_VALIDITY_HOURS");

        Quote quote = new Quote("Unreserved ticket", new Fare(total, BigDecimal.ZERO.setScale(2), BigDecimal.ZERO.setScale(2), total, r.passengers(), perPassenger),
                "Valid for " + hours + " hours from payment.",
                List.of("Valid for " + hours + " hours from the time your payment is confirmed.",
                        "A seat is not reserved. You can board unreserved coaches only.",
                        "Unreserved tickets cannot be cancelled or refunded in this prototype."), SOURCE);
        return new Priced(quote, fromId, toId, total, r.passengers(), r.category(), r.journeyKind());
    }

    private Priced pricePlatform(PlatformRequest r) {
        int max = fares.getInt("PLATFORM_MAX_TICKETS");
        if (r.tickets() > max) throw bad("TOO_MANY_TICKETS", "You can buy up to " + max + " platform tickets at a time.");
        UUID stationId = stationId(r.station().toUpperCase());
        BigDecimal each = fares.get("PLATFORM_FARE").setScale(2);
        BigDecimal total = each.multiply(BigDecimal.valueOf(r.tickets()));
        int hours = fares.getInt("PLATFORM_VALIDITY_HOURS");
        Quote quote = new Quote("Platform ticket", new Fare(total, BigDecimal.ZERO.setScale(2), BigDecimal.ZERO.setScale(2), total, r.tickets(), each),
                "Valid for " + hours + " hours from payment, at the station you chose.",
                List.of("Valid for " + hours + " hours from the time your payment is confirmed.",
                        "Valid only at the station you chose, for entering the station and platforms. It is not a travel ticket.",
                        "Platform tickets cannot be cancelled or refunded in this prototype."), SOURCE);
        return new Priced(quote, stationId, null, total, r.tickets(), null, null);
    }

    // ---- bookings --------------------------------------------------------------------------------

    @Transactional
    public BookingResponse createUnreserved(UUID userId, UnreservedRequest r, String idempotencyKey) {
        return create(userId, "UNRESERVED", idempotencyKey, () -> priceUnreserved(r));
    }

    @Transactional
    public BookingResponse createPlatform(UUID userId, PlatformRequest r, String idempotencyKey) {
        return create(userId, "PLATFORM", idempotencyKey, () -> pricePlatform(r));
    }

    private BookingResponse create(UUID userId, String type, String key, java.util.function.Supplier<Priced> pricing) {
        List<UUID> repeat = jdbc.queryForList("select id from bookings where user_id = ? and idempotency_key = ?", UUID.class, userId, key);
        if (!repeat.isEmpty()) return reservations.bookingView(repeat.get(0), userId);

        Priced p = pricing.get();
        UUID id = null;
        for (int attempt = 0; attempt < 5 && id == null; attempt++) {
            List<UUID> ids = jdbc.queryForList("""
                insert into bookings (reference, user_id, booking_type, status, mode, from_station_id, to_station_id, journey_date,
                                      base_fare, reservation_fee, total_amount, idempotency_key, payment_deadline, quantity, category, journey_kind)
                values (?, ?, ?, 'PAYMENT_PENDING', 'PROTOTYPE', ?, ?, (now() at time zone 'Asia/Kolkata')::date,
                        ?, 0, ?, ?, now() + (? * interval '1 minute'), ?, ?, ?)
                on conflict (user_id, idempotency_key) do nothing returning id
                """, UUID.class, Refs.booking(), userId, type, p.fromId(), p.toId(), p.total(), p.total(), key,
                fares.getInt("PAYMENT_WINDOW_MINUTES"), p.quantity(), p.category(), p.journeyKind());
            if (!ids.isEmpty()) id = ids.get(0);
            else {
                List<UUID> same = jdbc.queryForList("select id from bookings where user_id = ? and idempotency_key = ?", UUID.class, userId, key);
                if (!same.isEmpty()) id = same.get(0);
            }
        }
        if (id == null) throw new ApiException(HttpStatus.CONFLICT, "TRY_AGAIN", "We could not create your booking. Please try again.");
        audit.record(userId, "BOOKING_CREATED", "booking", String.valueOf(id), null);
        return reservations.bookingView(id, userId);
    }

    /** Confirms an unreserved or platform booking after payment. Returns false when it can no longer be honoured. */
    @Transactional
    public boolean tryConfirm(UUID bookingId) {
        Integer already = jdbc.queryForObject("select count(*) from bookings where id = ? and status = 'CONFIRMED'", Integer.class, bookingId);
        if (already != null && already > 0) return true;
        return jdbc.update("""
            update bookings set status = 'CONFIRMED', updated_at = now()
            where id = ? and status = 'PAYMENT_PENDING' and booking_type in ('UNRESERVED', 'PLATFORM')
            """, bookingId) == 1;
    }

    private UUID stationId(String code) {
        return jdbc.queryForList("select id from stations where code = ?", UUID.class, code).stream().findFirst()
                .orElseThrow(() -> bad("UNKNOWN_STATION", "We could not find that station. Choose one from the list."));
    }

    private static ApiException bad(String code, String message) { return new ApiException(HttpStatus.BAD_REQUEST, code, message); }
}
