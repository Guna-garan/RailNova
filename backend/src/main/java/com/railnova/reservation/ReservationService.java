package com.railnova.reservation;

import com.railnova.common.AuditService;
import com.railnova.exception.ApiException;
import com.railnova.reservation.ReservationModels.*;
import com.railnova.search.SearchService;
import com.railnova.security.JwtService;
import com.railnova.ticketing.FareConfig;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Reserved-ticket inventory. The database is the authority:
 * every seat change happens inside a transaction that first locks the inventory row, and the
 * unique (inventory, seat) constraint on seat_allocations is the final guard against double allocation.
 */
@Service
public class ReservationService {
    static final int HOLD_MINUTES = 10;
    static final int MAX_ACTIVE_HOLDS = 3;
    private static final DateTimeFormatter HHMM = DateTimeFormatter.ofPattern("HH:mm");
    private static final String LIVE = "('CANCELLED','FAILED')";
    private static final Map<String, String> LABELS = Map.of(
            "DRAFT", "Draft", "PENDING", "Pending", "PAYMENT_PENDING", "Awaiting payment", "CONFIRMED", "Confirmed",
            "WAITLISTED", "Waitlisted", "FAILED", "Failed", "CANCELLED", "Cancelled", "REFUND_PENDING", "Refund pending", "REFUNDED", "Refunded");

    private final JdbcTemplate jdbc;
    private final AuditService audit;
    private final FareConfig fares;
    private final JwtService jwt;
    private final TatkalWindow tatkal;
    private final com.railnova.notification.NotificationService notifications;

    public ReservationService(JdbcTemplate jdbc, AuditService audit, FareConfig fares, JwtService jwt, TatkalWindow tatkal,
                              com.railnova.notification.NotificationService notifications) {
        this.jdbc = jdbc;
        this.audit = audit;
        this.fares = fares;
        this.jwt = jwt;
        this.tatkal = tatkal;
        this.notifications = notifications;
    }

    // ---- internal row types ------------------------------------------------------------------

    private record Inventory(UUID id, int totalSeats, int generalSeats, LocalDate runDate, String scheduleStatus, UUID routeId) {}

    private record Stop(UUID stationId, String code, int order, BigDecimal distance, int day, LocalTime dep, LocalTime arr) {}

    private record HoldRow(UUID id, UUID userId, String status, Instant expiresAt, int seats, String quota, UUID inventoryId, UUID scheduleId,
                           LocalDate runDate, String trainNumber, String trainName, UUID classId, String classCode, String className,
                           BigDecimal perKm, BigDecimal fee, UUID fromStationId, UUID toStationId, String fromCode, String fromName,
                           String toCode, String toName, int fromDay, int toDay, LocalTime dep, LocalTime arr, BigDecimal distance) {}

    private static final String HOLD_SELECT = """
        select h.id, h.user_id, h.status, h.expires_at, cardinality(h.seat_numbers) as seats, inv.quota as quota, inv.id as inventory_id,
               s.id as schedule_id, s.run_date, t.number, t.name as train_name, c.id as class_id, c.code as class_code, c.name as class_name,
               c.fare_per_km, c.reservation_fee, h.from_station_id, h.to_station_id,
               fs.code as from_code, fs.name as from_name, ts.code as to_code, ts.name as to_name,
               f.day_offset as from_day, tt.day_offset as to_day, f.departure_time as dep_time, tt.arrival_time as arr_time,
               (tt.distance_km - f.distance_km) as distance_km
        from seat_holds h
        join journey_inventory inv on inv.id = h.inventory_id
        join schedules s on s.id = inv.schedule_id
        join trains t on t.id = s.train_id
        join travel_classes c on c.id = inv.travel_class_id
        join stations fs on fs.id = h.from_station_id
        join stations ts on ts.id = h.to_station_id
        join route_stations f on f.route_id = s.route_id and f.station_id = h.from_station_id
        join route_stations tt on tt.route_id = s.route_id and tt.station_id = h.to_station_id
        """;

    private HoldRow mapHold(java.sql.ResultSet rs, int i) throws java.sql.SQLException {
        return new HoldRow(rs.getObject("id", UUID.class), rs.getObject("user_id", UUID.class), rs.getString("status"),
                rs.getObject("expires_at", OffsetDateTime.class).toInstant(), rs.getInt("seats"), rs.getString("quota"), rs.getObject("inventory_id", UUID.class),
                rs.getObject("schedule_id", UUID.class), rs.getObject("run_date", LocalDate.class), rs.getString("number"),
                rs.getString("train_name"), rs.getObject("class_id", UUID.class), rs.getString("class_code"), rs.getString("class_name"),
                rs.getBigDecimal("fare_per_km"), rs.getBigDecimal("reservation_fee"), rs.getObject("from_station_id", UUID.class),
                rs.getObject("to_station_id", UUID.class), rs.getString("from_code"), rs.getString("from_name"),
                rs.getString("to_code"), rs.getString("to_name"), rs.getInt("from_day"), rs.getInt("to_day"),
                rs.getObject("dep_time", LocalTime.class), rs.getObject("arr_time", LocalTime.class), rs.getBigDecimal("distance_km"));
    }

    // ---- holds -----------------------------------------------------------------------------------

    @Transactional
    public HoldResponse createHold(UUID userId, HoldRequest req, String idempotencyKey) {
        String from = req.from().toUpperCase(), to = req.to().toUpperCase();
        if (from.equals(to)) throw bad("SAME_STATION", "Choose two different stations.");
        String quota = req.quota() == null ? "GENERAL" : req.quota();
        if ("TATKAL".equals(quota) && req.seatCount() > 4) throw bad("TATKAL_LIMIT", "Tatkal bookings are limited to 4 passengers at a time.");

        // 1. Lock the inventory row. Everything that changes this class's seats is serialised on it.
        Inventory inv = jdbc.query("""
            select inv.id, inv.total_seats, s.run_date, s.status as schedule_status, s.route_id,
                   (select g.total_seats from journey_inventory g where g.schedule_id = inv.schedule_id
                      and g.travel_class_id = inv.travel_class_id and g.quota = 'GENERAL') as general_seats
            from journey_inventory inv
            join schedules s on s.id = inv.schedule_id
            join travel_classes c on c.id = inv.travel_class_id
            where inv.schedule_id = ? and upper(c.code) = upper(?) and inv.quota = ?
            for update of inv
            """, (rs, i) -> new Inventory(rs.getObject("id", UUID.class), rs.getInt("total_seats"), rs.getInt("general_seats"), rs.getObject("run_date", LocalDate.class),
                rs.getString("schedule_status"), rs.getObject("route_id", UUID.class)), req.scheduleId(), req.travelClass(), quota)
            .stream().findFirst()
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_AVAILABLE", "That train or class is not available on this date."));

        // 2. A repeated request with the same key returns the original hold instead of taking more seats.
        List<UUID> existing = jdbc.queryForList("select id from seat_holds where user_id = ? and idempotency_key = ?", UUID.class, userId, idempotencyKey);
        if (!existing.isEmpty()) return holdView(existing.get(0), userId);

        if ("CANCELLED".equals(inv.scheduleStatus())) throw bad("TRAIN_CANCELLED", "This train is not running on that date.");
        Stop sFrom = stop(inv.routeId(), from), sTo = stop(inv.routeId(), to);
        if (sFrom == null || sTo == null || sFrom.order() >= sTo.order()) throw bad("NOT_ON_ROUTE", "This train does not run between those stations.");
        assertNotDeparted(inv.runDate().plusDays(sFrom.day()), sFrom.dep());
        if ("TATKAL".equals(quota)) {
            // Tatkal needs a fresh password confirmation, and only opens at its published time. Nothing here can be skipped.
            if (jwt.parseReverify(req.reverifyToken()).filter(userId::equals).isEmpty()) {
                throw new ApiException(HttpStatus.FORBIDDEN, "REVERIFY_REQUIRED", "Please confirm your password again to continue with Tatkal booking.");
            }
            Instant opens = tatkal.opensAt(inv.runDate().plusDays(sFrom.day()), req.travelClass());
            if (Instant.now().isBefore(opens)) {
                throw new ApiException(HttpStatus.CONFLICT, "TATKAL_NOT_OPEN", "Tatkal booking for this train has not opened yet. It opens at "
                        + java.time.format.DateTimeFormatter.ofPattern("d MMM, h:mm a").format(opens.atZone(SearchService.IST)) + " India time.");
            }
        }

        Integer active = jdbc.queryForObject(
            "select count(*) from seat_holds where user_id = ? and status = 'ACTIVE' and expires_at > now()", Integer.class, userId);
        if (active != null && active >= MAX_ACTIVE_HOLDS) {
            throw new ApiException(HttpStatus.CONFLICT, "TOO_MANY_HOLDS",
                    "You already have " + MAX_ACTIVE_HOLDS + " sets of seats on hold. Finish or cancel one before holding more.");
        }

        // 3. Choose the lowest free seat numbers: not allocated, and not in any live hold. Tatkal seats are numbered after the general ones.
        int firstSeat = "TATKAL".equals(quota) ? inv.generalSeats() + 1 : 1;
        List<Integer> seats = jdbc.queryForList("""
            select n from generate_series(?, ?) n
            where not exists (select 1 from seat_allocations a where a.inventory_id = ? and a.seat_number = n)
              and not exists (select 1 from seat_holds h where h.inventory_id = ? and h.status = 'ACTIVE'
                              and h.expires_at > now() and n = any(h.seat_numbers))
            order by n limit ?
            """, Integer.class, firstSeat, firstSeat + inv.totalSeats() - 1, inv.id(), inv.id(), req.seatCount());
        if (seats.size() < req.seatCount()) {
            throw new ApiException(HttpStatus.CONFLICT, "SOLD_OUT", seats.isEmpty()
                    ? "Sorry, these seats have just sold out. Please choose another class or train."
                    : "Only " + seats.size() + (seats.size() == 1 ? " seat is" : " seats are") + " left in this class. Please choose fewer passengers or another class.");
        }

        String seatArray = seats.stream().map(String::valueOf).collect(Collectors.joining(",", "{", "}"));
        UUID id = jdbc.queryForObject("""
            insert into seat_holds (inventory_id, user_id, seat_numbers, expires_at, idempotency_key, from_station_id, to_station_id)
            values (?, ?, ?::int[], now() + (? * interval '1 minute'), ?, ?, ?) returning id
            """, UUID.class, inv.id(), userId, seatArray, HOLD_MINUTES, idempotencyKey, sFrom.stationId(), sTo.stationId());
        audit.record(userId, "SEATS_HELD", "seat_hold", String.valueOf(id), null);
        return holdView(id, userId);
    }

    @Transactional
    public HoldResponse getHold(UUID userId, UUID holdId) {
        return holdView(holdId, userId);
    }

    @Transactional
    public void releaseHold(UUID userId, UUID holdId) {
        HoldRow h = lockedHold(holdId, userId);
        Integer live = jdbc.queryForObject("select count(*) from bookings where hold_id = ? and status not in " + LIVE, Integer.class, holdId);
        if (live != null && live > 0) throw new ApiException(HttpStatus.CONFLICT, "HOLD_IN_USE", "These seats belong to a booking. Cancel the booking instead.");
        if ("ACTIVE".equals(h.status())) jdbc.update("update seat_holds set status = 'RELEASED' where id = ?", holdId);
    }

    // ---- bookings --------------------------------------------------------------------------------

    @Transactional
    public BookingResponse createBooking(UUID userId, BookingRequest req, String idempotencyKey) {
        List<UUID> repeat = jdbc.queryForList("select id from bookings where user_id = ? and idempotency_key = ?", UUID.class, userId, idempotencyKey);
        if (!repeat.isEmpty()) return bookingView(repeat.get(0), userId);

        HoldRow hold = lockedHold(req.holdId(), userId);
        boolean live = "ACTIVE".equals(hold.status()) && hold.expiresAt().isAfter(Instant.now());
        if (!live) throw new ApiException(HttpStatus.CONFLICT, "HOLD_EXPIRED", "Your seats are no longer held. Please search again.");
        // A hold can outlive the departure time; never create a booking for a train that has already left.
        assertNotDeparted(hold.runDate().plusDays(hold.fromDay()), hold.dep());
        Integer existing = jdbc.queryForObject("select count(*) from bookings where hold_id = ? and status not in " + LIVE, Integer.class, hold.id());
        if (existing != null && existing > 0) throw new ApiException(HttpStatus.CONFLICT, "HOLD_IN_USE", "A booking already exists for these seats.");
        if (req.passengers().size() != hold.seats()) {
            throw bad("PASSENGER_COUNT", "You are holding " + hold.seats() + (hold.seats() == 1 ? " seat" : " seats")
                    + ", so please enter exactly " + hold.seats() + (hold.seats() == 1 ? " passenger." : " passengers."));
        }

        Fare fare = fare(hold.distance(), hold.perKm(), hold.fee(), hold.seats(), tatkalPercent(hold.quota()));
        UUID bookingId = null;
        for (int attempt = 0; attempt < 5 && bookingId == null; attempt++) {
            List<UUID> ids = jdbc.queryForList("""
                insert into bookings (reference, user_id, booking_type, status, mode, hold_id, schedule_id, travel_class_id,
                                      from_station_id, to_station_id, journey_date, base_fare, reservation_fee, total_amount,
                                      idempotency_key, payment_deadline)
                values (?, ?, 'RESERVED', 'PAYMENT_PENDING', 'PROTOTYPE', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                on conflict (user_id, idempotency_key) do nothing returning id
                """, UUID.class, newReference(), userId, hold.id(), hold.scheduleId(), hold.classId(), hold.fromStationId(), hold.toStationId(),
                hold.runDate().plusDays(hold.fromDay()), fare.baseFare(), fare.reservationFee(), fare.total(), idempotencyKey,
                Timestamp.from(hold.expiresAt()));
            if (!ids.isEmpty()) bookingId = ids.get(0);
            else {
                // Another request with the same key won the race: return the booking it created.
                List<UUID> same = jdbc.queryForList("select id from bookings where user_id = ? and idempotency_key = ?", UUID.class, userId, idempotencyKey);
                if (!same.isEmpty()) bookingId = same.get(0);
            }
        }
        if (bookingId == null) throw new ApiException(HttpStatus.CONFLICT, "TRY_AGAIN", "We could not create your booking. Please try again.");

        List<PassengerInput> ps = req.passengers();
        for (int i = 0; i < ps.size(); i++) {
            PassengerInput p = ps.get(i);
            jdbc.update("insert into booking_passengers (booking_id, full_name, age, gender, berth_preference, position) values (?,?,?,?,?,?)",
                    bookingId, p.fullName().trim(), p.age(), p.gender(), p.berthPreference() == null ? "NONE" : p.berthPreference(), i);
        }
        audit.record(userId, "BOOKING_CREATED", "booking", String.valueOf(bookingId), null);
        return bookingView(bookingId, userId);
    }

    /**
     * Turns held seats into allocated seats once payment has been verified. Returns false, without changing anything,
     * when the booking can no longer be honoured (seats released, booking cancelled), so the caller can refund instead.
     */
    @Transactional
    public boolean tryConfirmAfterPayment(UUID bookingId) {
        var b = jdbc.query("select user_id, status, hold_id from bookings where id = ? and booking_type = 'RESERVED' for update",
                (rs, i) -> new Object[] {rs.getObject("user_id", UUID.class), rs.getString("status"), rs.getObject("hold_id", UUID.class)}, bookingId)
                .stream().findFirst().orElse(null);
        if (b == null) return false;
        UUID userId = (UUID) b[0];
        if ("CONFIRMED".equals(b[1])) return true;
        if (!"PAYMENT_PENDING".equals(b[1]) || b[2] == null) return false;

        UUID holdId = (UUID) b[2];
        var hold = jdbc.query("select inventory_id, array_to_string(seat_numbers, ',') as seats, status, (expires_at > now()) as live from seat_holds where id = ? for update",
                (rs, i) -> Map.<String, Object>of("inv", rs.getObject("inventory_id", UUID.class), "seats", rs.getString("seats"),
                        "status", rs.getString("status"), "live", rs.getBoolean("live")), holdId).stream().findFirst().orElse(null);
        if (hold == null || !"ACTIVE".equals(hold.get("status")) || !(Boolean) hold.get("live")) return false;

        List<Integer> seats = java.util.Arrays.stream(((String) hold.get("seats")).split(",")).map(Integer::parseInt).toList();
        List<UUID> passengerIds = jdbc.queryForList("select id from booking_passengers where booking_id = ? order by position", UUID.class, bookingId);
        if (seats.size() != passengerIds.size()) throw new IllegalStateException("Seat count does not match passenger count for booking " + bookingId);

        for (int i = 0; i < seats.size(); i++) {
            jdbc.update("insert into seat_allocations (inventory_id, seat_number, booking_passenger_id) values (?,?,?)", hold.get("inv"), seats.get(i), passengerIds.get(i));
            jdbc.update("update booking_passengers set seat_status = 'ALLOCATED', seat_number = ? where id = ?", seats.get(i), passengerIds.get(i));
        }
        jdbc.update("update bookings set status = 'CONFIRMED', updated_at = now() where id = ?", bookingId);
        jdbc.update("update seat_holds set status = 'CONVERTED' where id = ?", holdId);
        audit.record(userId, "BOOKING_CONFIRMED", "booking", String.valueOf(bookingId), null);
        return true;
    }

    @Transactional
    public BookingResponse confirmAfterPayment(UUID bookingId) {
        if (!tryConfirmAfterPayment(bookingId)) {
            throw new ApiException(HttpStatus.CONFLICT, "SEATS_RELEASED", "The held seats were released before confirmation.");
        }
        UUID userId = jdbc.queryForObject("select user_id from bookings where id = ?", UUID.class, bookingId);
        return bookingView(bookingId, userId);
    }

    @Transactional
    public BookingResponse cancel(UUID userId, UUID bookingId) {
        record Row(String status, String type, UUID holdId) {}
        Row row = jdbc.query("select status, booking_type, hold_id from bookings where id = ? and user_id = ? for update",
                (rs, i) -> new Row(rs.getString(1), rs.getString(2), rs.getObject(3, UUID.class)), bookingId, userId)
                .stream().findFirst().orElseThrow(ReservationService::bookingNotFound);
        if ("CANCELLED".equals(row.status())) return bookingView(bookingId, userId);

        Integer inFlight = jdbc.queryForObject("select count(*) from payments where booking_id = ? and status in ('INITIATED','PENDING','TIMED_OUT')", Integer.class, bookingId);
        if (inFlight != null && inFlight > 0) {
            throw new ApiException(HttpStatus.CONFLICT, "PAYMENT_IN_PROGRESS", "A payment for this booking is still being checked. Please wait for the result before cancelling.");
        }

        if (List.of("DRAFT", "PENDING", "PAYMENT_PENDING").contains(row.status())) {
            jdbc.update("update bookings set status = 'CANCELLED', updated_at = now() where id = ?", bookingId);
            jdbc.update("update booking_passengers set seat_status = 'CANCELLED' where booking_id = ?", bookingId);
            if (row.holdId() != null) jdbc.update("update seat_holds set status = 'RELEASED' where id = ? and status = 'ACTIVE'", row.holdId());
            audit.record(userId, "BOOKING_CANCELLED", "booking", String.valueOf(bookingId), null);
            return bookingView(bookingId, userId);
        }
        if (!"CONFIRMED".equals(row.status())) {
            throw new ApiException(HttpStatus.CONFLICT, "NOT_CANCELLABLE", "This booking can no longer be cancelled.");
        }

        BookingResponse view = bookingView(bookingId, userId);
        if (view.refundIfCancelled() == null) {
            throw new ApiException(HttpStatus.CONFLICT, "NOT_REFUNDABLE", "RESERVED".equals(row.type())
                    ? "This train has already left, so the booking can no longer be cancelled."
                    : "Unreserved and platform tickets cannot be cancelled or refunded in this prototype.");
        }
        UUID paymentId = jdbc.queryForList("select id from payments where booking_id = ? and status = 'SUCCEEDED' order by created_at desc limit 1", UUID.class, bookingId)
                .stream().findFirst().orElseThrow(() -> new IllegalStateException("Confirmed booking without a successful payment: " + bookingId));

        // Free the seats first, then record the cancellation and the refund that is now owed.
        jdbc.update("delete from seat_allocations where booking_passenger_id in (select id from booking_passengers where booking_id = ?)", bookingId);
        jdbc.update("update booking_passengers set seat_status = 'CANCELLED' where booking_id = ?", bookingId);
        jdbc.update("update bookings set status = 'REFUND_PENDING', updated_at = now() where id = ?", bookingId);
        UUID cancellationId = jdbc.queryForObject("insert into cancellations (booking_id, reason) values (?, ?) returning id", UUID.class, bookingId, "Cancelled by the passenger");
        jdbc.update("insert into refunds (cancellation_id, payment_id, amount) values (?, ?, ?)", cancellationId, paymentId, view.refundIfCancelled());
        audit.record(userId, "BOOKING_CANCELLED_REFUND_DUE", "booking", String.valueOf(bookingId), null);
        notifications.forBooking(bookingId, "BOOKING_CANCELLED", "Booking cancelled", "You cancelled booking {ref}. Your refund is on its way.");
        return bookingView(bookingId, userId);
    }

    /** Releases expired holds and fails bookings that were never paid. Safe to run at any time. */
    @Transactional
    public void expireStale() {
        jdbc.update("update seat_holds set status = 'EXPIRED' where status = 'ACTIVE' and expires_at <= now()");
        // A booking whose payment is still being checked is never failed from under the passenger.
        jdbc.update("""
            with failed as (
              update bookings b set status = 'FAILED', updated_at = now()
              where b.status in ('PENDING', 'PAYMENT_PENDING')
                and (exists (select 1 from seat_holds h where h.id = b.hold_id and h.status = 'EXPIRED')
                     or (b.hold_id is null and b.payment_deadline <= now()))
                and not exists (select 1 from payments p where p.booking_id = b.id and p.status in ('INITIATED', 'PENDING', 'TIMED_OUT'))
                -- A booking whose payment already succeeded must never be failed by an expiry sweep.
                and not exists (select 1 from payments p where p.booking_id = b.id and p.status = 'SUCCEEDED')
              returning b.id, b.user_id, b.reference),
            gone as (
              update booking_passengers p set seat_status = 'CANCELLED' from failed where p.booking_id = failed.id returning p.id)
            insert into notifications (user_id, type, title, body, dedupe_key)
            select user_id, 'BOOKING_FAILED', 'Booking not completed',
                   'Your booking ' || reference || ' was not completed because the time to pay ran out. No payment was taken.', 'BOOKING_FAILED:' || id
            from failed on conflict (user_id, dedupe_key) do nothing
            """);
    }

    @Transactional
    public BookingResponse getBooking(UUID userId, UUID bookingId) {
        expireStale();
        return bookingView(bookingId, userId);
    }

    @Transactional
    public PageOf<BookingSummary> list(UUID userId, int page, int size) {
        expireStale();
        int pageSize = Math.min(Math.max(size, 1), 50), pageIndex = Math.max(page, 0);
        Long total = jdbc.queryForObject("select count(*) from bookings where user_id = ?", Long.class, userId);
        List<BookingSummary> items = jdbc.query(BOOKING_SELECT + " where b.user_id = ? order by b.created_at desc limit ? offset ?",
                (rs, i) -> {
                    String status = rs.getString("status");
                    LocalTime dep = rs.getObject("dep_time", LocalTime.class);
                    OffsetDateTime deadline = rs.getObject("payment_deadline", OffsetDateTime.class);
                    String type = rs.getString("booking_type");
                    int count = "RESERVED".equals(type) ? rs.getInt("pax_count") : rs.getInt("quantity");
                    return new BookingSummary(rs.getObject("id", UUID.class), rs.getString("reference"), type, titleFor(type, rs.getString("train_name")),
                            status, LABELS.getOrDefault(status, status), rs.getString("number"), rs.getString("train_name"),
                            rs.getString("from_name"), rs.getString("to_name"), rs.getObject("journey_date", LocalDate.class).toString(),
                            dep == null ? null : dep.format(HHMM), count, rs.getBigDecimal("total_amount"), deadline == null ? null : deadline.toInstant());
                }, userId, pageSize, pageIndex * pageSize);
        return new PageOf<>(items, pageIndex, pageSize, total == null ? 0 : total);
    }

    // ---- views -----------------------------------------------------------------------------------

    private HoldResponse holdView(UUID holdId, UUID userId) {
        HoldRow h = jdbc.query(HOLD_SELECT + " where h.id = ? and h.user_id = ?", this::mapHold, holdId, userId).stream().findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "HOLD_NOT_FOUND", "We could not find those held seats."));
        boolean expired = "ACTIVE".equals(h.status()) && !h.expiresAt().isAfter(Instant.now());
        return new HoldResponse(h.id(), expired ? "EXPIRED" : h.status(), h.expiresAt(), h.seats(), h.scheduleId(), h.trainNumber(), h.trainName(),
                h.classCode(), h.className(), stopRef(h.fromCode(), h.fromName(), h.dep(), h.runDate().plusDays(h.fromDay())),
                stopRef(h.toCode(), h.toName(), h.arr(), h.runDate().plusDays(h.toDay())),
                fare(h.distance(), h.perKm(), h.fee(), h.seats(), tatkalPercent(h.quota())), SearchService.SOURCE);
    }

    private static final String BOOKING_SELECT = """
        select b.id, b.reference, b.booking_type, b.status, b.mode, b.payment_deadline, b.created_at, b.base_fare, b.reservation_fee,
               b.total_amount, b.journey_date, b.quantity, b.category, b.journey_kind,
               s.run_date, t.number, t.name as train_name, c.code as class_code, c.name as class_name,
               fs.code as from_code, fs.name as from_name, ts.code as to_code, ts.name as to_name,
               f.day_offset as from_day, tt.day_offset as to_day, f.departure_time as dep_time, tt.arrival_time as arr_time,
               (select count(*) from booking_passengers bp where bp.booking_id = b.id) as pax_count
        from bookings b
        left join schedules s on s.id = b.schedule_id
        left join trains t on t.id = s.train_id
        left join travel_classes c on c.id = b.travel_class_id
        left join stations fs on fs.id = b.from_station_id
        left join stations ts on ts.id = b.to_station_id
        left join route_stations f on f.route_id = s.route_id and f.station_id = b.from_station_id
        left join route_stations tt on tt.route_id = s.route_id and tt.station_id = b.to_station_id
        """;

    static String titleFor(String type, String trainName) {
        return switch (type) {
            case "RESERVED" -> trainName;
            case "UNRESERVED" -> "Unreserved ticket";
            default -> "Platform ticket";
        };
    }

    /** Shows one booking to its owner. Anyone else gets "not found", so existence is never revealed. */
    public BookingResponse bookingView(UUID bookingId, UUID userId) {
        BookingResponse base = jdbc.query(BOOKING_SELECT + " where b.id = ? and b.user_id = ?", (rs, i) -> {
            String status = rs.getString("status"), type = rs.getString("booking_type");
            LocalDate journey = rs.getObject("journey_date", LocalDate.class), run = rs.getObject("run_date", LocalDate.class);
            LocalDate depDate = run != null ? run.plusDays(rs.getInt("from_day")) : journey;
            LocalDate arrDate = run != null ? run.plusDays(rs.getInt("to_day")) : journey;
            LocalTime depTime = rs.getObject("dep_time", LocalTime.class);
            String toCode = rs.getString("to_code");
            StopRef dep = stopRef(rs.getString("from_code"), rs.getString("from_name"), depTime, depDate);
            StopRef arr = toCode == null ? null : stopRef(toCode, rs.getString("to_name"), rs.getObject("arr_time", LocalTime.class), arrDate);
            OffsetDateTime deadline = rs.getObject("payment_deadline", OffsetDateTime.class);
            BigDecimal baseFare = rs.getBigDecimal("base_fare"), fee = rs.getBigDecimal("reservation_fee"), total = rs.getBigDecimal("total_amount");

            BigDecimal refund = null;
            if ("CONFIRMED".equals(status) && "RESERVED".equals(type) && depTime != null
                    && LocalDateTime.of(depDate, depTime).isAfter(LocalDateTime.now(SearchService.IST))) {
                BigDecimal keep = BigDecimal.valueOf(100).subtract(fares.get("CANCEL_CHARGE_PERCENT"));
                refund = total.multiply(keep).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
            }
            return new BookingResponse(rs.getObject("id", UUID.class), rs.getString("reference"), type, titleFor(type, rs.getString("train_name")),
                    status, LABELS.getOrDefault(status, status), rs.getString("mode"), "Prototype booking. Not an official railway ticket.",
                    deadline == null ? null : deadline.toInstant(), rs.getString("number"), rs.getString("train_name"),
                    rs.getString("class_code"), rs.getString("class_name"), dep, arr, rs.getInt("quantity"), rs.getString("category"),
                    rs.getString("journey_kind"), new Fare(baseFare, fee, total.subtract(baseFare).subtract(fee), total, rs.getInt("quantity"), BigDecimal.ZERO), List.of(), refund,
                    rs.getObject("created_at", OffsetDateTime.class).toInstant());
        }, bookingId, userId).stream().findFirst().orElseThrow(ReservationService::bookingNotFound);

        List<PassengerView> passengers = jdbc.query(
                "select full_name, age, gender, berth_preference, seat_status, seat_number from booking_passengers where booking_id = ? order by position",
                (rs, i) -> new PassengerView(rs.getString("full_name"), rs.getInt("age"), rs.getString("gender"), rs.getString("berth_preference"),
                        rs.getString("seat_status"), (Integer) rs.getObject("seat_number")), bookingId);
        int n = "RESERVED".equals(base.bookingType()) ? passengers.size() : base.quantity();
        BigDecimal per = n == 0 ? BigDecimal.ZERO : base.fare().total().divide(BigDecimal.valueOf(n), 2, RoundingMode.HALF_UP);
        return new BookingResponse(base.id(), base.reference(), base.bookingType(), base.title(), base.status(), base.statusLabel(), base.mode(),
                base.modeLabel(), base.paymentDeadline(), base.trainNumber(), base.trainName(), base.classCode(), base.className(),
                base.departure(), base.arrival(), n, base.category(), base.journeyKind(),
                new Fare(base.fare().baseFare(), base.fare().reservationFee(), base.fare().tatkalCharge(), base.fare().total(), n, per), passengers,
                base.refundIfCancelled(), base.createdAt());
    }

    // ---- helpers ---------------------------------------------------------------------------------

    private HoldRow lockedHold(UUID holdId, UUID userId) {
        jdbc.query("select id from seat_holds where id = ? and user_id = ? for update", (rs, i) -> rs.getObject(1, UUID.class), holdId, userId)
                .stream().findFirst().orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "HOLD_NOT_FOUND", "We could not find those held seats."));
        return jdbc.query(HOLD_SELECT + " where h.id = ? and h.user_id = ?", this::mapHold, holdId, userId).stream().findFirst().orElseThrow();
    }

    private Stop stop(UUID routeId, String code) {
        return jdbc.query("""
            select s.id, s.code, rs.stop_order, rs.distance_km, rs.day_offset, rs.departure_time, rs.arrival_time
            from route_stations rs join stations s on s.id = rs.station_id where rs.route_id = ? and s.code = ?
            """, (rs, i) -> new Stop(rs.getObject("id", UUID.class), rs.getString("code"), rs.getInt("stop_order"), rs.getBigDecimal("distance_km"),
                rs.getInt("day_offset"), rs.getObject("departure_time", LocalTime.class), rs.getObject("arrival_time", LocalTime.class)), routeId, code)
            .stream().findFirst().orElse(null);
    }

    private static void assertNotDeparted(LocalDate departureDate, LocalTime departureTime) {
        LocalDateTime now = LocalDateTime.now(SearchService.IST);
        if (departureTime != null && !LocalDateTime.of(departureDate, departureTime).isAfter(now)) {
            throw bad("ALREADY_DEPARTED", "This train has already left. Please choose a later train or date.");
        }
    }

    private BigDecimal tatkalPercent(String quota) { return "TATKAL".equals(quota) ? fares.get("TATKAL_CHARGE_PERCENT") : BigDecimal.ZERO; }

    /** Fare for a journey: base fare, reservation fee, and (for Tatkal) a separate, visible Tatkal charge. */
    public static Fare fare(BigDecimal distance, BigDecimal perKm, BigDecimal fee, int passengers, BigDecimal tatkalPercent) {
        BigDecimal base = distance.multiply(perKm).setScale(0, RoundingMode.HALF_UP).setScale(2);
        BigDecimal reservation = fee.setScale(2, RoundingMode.HALF_UP);
        BigDecimal tatkal = base.multiply(tatkalPercent).divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP).setScale(2);
        BigDecimal per = base.add(reservation).add(tatkal);
        BigDecimal n = BigDecimal.valueOf(passengers);
        return new Fare(base.multiply(n), reservation.multiply(n), tatkal.multiply(n), per.multiply(n), passengers, per);
    }

    private static StopRef stopRef(String code, String name, LocalTime time, LocalDate date) {
        return new StopRef(code, name, time == null ? null : time.format(HHMM), date.toString());
    }

    private static String newReference() { return com.railnova.common.Refs.booking(); }

    private static ApiException bookingNotFound() {
        return new ApiException(HttpStatus.NOT_FOUND, "BOOKING_NOT_FOUND", "We could not find that booking.");
    }

    private static ApiException bad(String code, String message) { return new ApiException(HttpStatus.BAD_REQUEST, code, message); }
}
