package com.railnova.fastpass;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.railnova.common.AuditService;
import com.railnova.exception.ApiException;
import com.railnova.fastpass.FastPassModels.*;
import com.railnova.reservation.ReservationModels.Fare;
import com.railnova.reservation.ReservationModels.PassengerInput;
import com.railnova.reservation.ReservationModels.StopRef;
import com.railnova.reservation.ReservationService;
import com.railnova.reservation.TatkalWindow;
import com.railnova.search.SearchService;
import com.railnova.ticketing.FareConfig;
//import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * FastPass only prepares. It stores choices and counts down to the published Tatkal opening time.
 * It never submits a booking, never pays, and never skips a check: the passenger confirms every step.
 */
@Service
public class FastPassService {
    static final String NOTE = "FastPass helps you prepare. You still confirm your password, review every detail and pay yourself. It does not skip queues, checks or railway rules.";
    private static final int MAX_PLANS = 10;
    private static final DateTimeFormatter HHMM = DateTimeFormatter.ofPattern("HH:mm");

    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;
    private final TatkalWindow window;
    private final FareConfig fares;
    private final AuditService audit;

    public FastPassService(JdbcTemplate jdbc, ObjectMapper mapper, TatkalWindow window, FareConfig fares, AuditService audit) {
        this.jdbc = jdbc;
        this.mapper = mapper;
        this.window = window;
        this.fares = fares;
        this.audit = audit;
    }

    private static final String SELECT = """
        select p.id, p.schedule_id, p.passengers::text as passengers, p.payment_ready, p.quota,
               s.run_date, t.number, t.name as train_name, c.code as class_code, c.name as class_name, c.fare_per_km, c.reservation_fee,
               fs.code as from_code, fs.name as from_name, ts.code as to_code, ts.name as to_name,
               f.day_offset as from_day, tt.day_offset as to_day, f.departure_time as dep_time, tt.arrival_time as arr_time,
               (tt.distance_km - f.distance_km) as distance_km,
               p.travel_class_id, s.status as schedule_status
        from fastpass_plans p
        join schedules s on s.id = p.schedule_id
        join trains t on t.id = s.train_id
        join travel_classes c on c.id = p.travel_class_id
        join stations fs on fs.id = p.from_station_id
        join stations ts on ts.id = p.to_station_id
        join route_stations f on f.route_id = s.route_id and f.station_id = p.from_station_id
        join route_stations tt on tt.route_id = s.route_id and tt.station_id = p.to_station_id
        """;

    @Transactional
    public PlanResponse create(UUID userId, PlanRequest req) {
        Integer count = jdbc.queryForObject("select count(*) from fastpass_plans where user_id = ?", Integer.class, userId);
        if (count != null && count >= MAX_PLANS) throw new ApiException(HttpStatus.CONFLICT, "TOO_MANY_PLANS", "You can keep up to " + MAX_PLANS + " FastPass plans. Please delete one first.");
        List<UUID> created = jdbc.queryForList("""
            insert into fastpass_plans (user_id, schedule_id, travel_class_id, from_station_id, to_station_id, passengers, payment_ready)
            select ?, s.id, c.id, fs.id, ts.id, ?::jsonb, ?
            from schedules s
            join train_classes tc on tc.train_id = s.train_id
            join travel_classes c on c.id = tc.travel_class_id and upper(c.code) = upper(?)
            join stations fs on fs.code = upper(?)
            join stations ts on ts.code = upper(?)
            join route_stations f on f.route_id = s.route_id and f.station_id = fs.id
            join route_stations tt on tt.route_id = s.route_id and tt.station_id = ts.id and tt.stop_order > f.stop_order
            where s.id = ? and s.status <> 'CANCELLED'
            returning id
            """, UUID.class, userId, json(req.passengers()), req.paymentReady(), req.travelClass(), req.from(), req.to(), req.scheduleId());
        if (created.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST, "NOT_AVAILABLE", "That train does not run between those stations in that class.");
        UUID id = created.get(0);
        audit.record(userId, "FASTPASS_CREATED", "fastpass", String.valueOf(id), null);
        return view(id, userId);
    }

    @Transactional
    public PlanResponse update(UUID userId, UUID id, PlanRequest req) {
        view(id, userId); // ownership
        jdbc.update("update fastpass_plans set passengers = ?::jsonb, payment_ready = ?, updated_at = now() where id = ? and user_id = ?",
                json(req.passengers()), req.paymentReady(), id, userId);
        return view(id, userId);
    }

    @Transactional(readOnly = true)
    public List<PlanResponse> list(UUID userId) {
        return jdbc.queryForList("select id from fastpass_plans where user_id = ? order by created_at desc", UUID.class, userId)
                .stream().map(id -> view(id, userId)).toList();
    }

    @Transactional(readOnly = true)
    public PlanResponse get(UUID userId, UUID id) { return view(id, userId); }

    @Transactional
    public void delete(UUID userId, UUID id) {
        if (jdbc.update("delete from fastpass_plans where id = ? and user_id = ?", id, userId) == 0) throw notFound();
    }

    private PlanResponse view(UUID id, UUID userId) {
        return jdbc.query(SELECT + " where p.id = ? and p.user_id = ?", (rs, i) -> {
            LocalDate run = rs.getObject("run_date", LocalDate.class);
            LocalDate depDate = run.plusDays(rs.getInt("from_day")), arrDate = run.plusDays(rs.getInt("to_day"));
            LocalTime dep = rs.getObject("dep_time", LocalTime.class), arr = rs.getObject("arr_time", LocalTime.class);
            String classCode = rs.getString("class_code");
            List<PassengerInput> people = parse(rs.getString("passengers"));
            boolean ready = rs.getBoolean("payment_ready");
            Instant opens = window.opensAt(depDate, classCode);
            Instant now = Instant.now();
            boolean departed = dep != null && !LocalDateTime.of(depDate, dep).isAfter(LocalDateTime.now(SearchService.IST));
            String status = departed || "CANCELLED".equals(rs.getString("schedule_status")) ? "CLOSED" : now.isBefore(opens) ? "WAITING" : "OPEN";
            Fare estimate = ReservationService.fare(rs.getBigDecimal("distance_km"), rs.getBigDecimal("fare_per_km"), rs.getBigDecimal("reservation_fee"),
                    people.size(), fares.get("TATKAL_CHARGE_PERCENT"));
            Integer free = jdbc.queryForObject("""
                select inv.total_seats - (select count(*) from seat_allocations a where a.inventory_id = inv.id)
                       - coalesce((select sum(cardinality(h.seat_numbers)) from seat_holds h where h.inventory_id = inv.id and h.status = 'ACTIVE' and h.expires_at > now()), 0)
                from journey_inventory inv where inv.schedule_id = ? and inv.travel_class_id = ? and inv.quota = 'TATKAL'
                """, Integer.class, rs.getObject("schedule_id", UUID.class), rs.getObject("travel_class_id", UUID.class));
            List<ChecklistItem> checklist = List.of(
                    new ChecklistItem("Train, class and stations chosen", true),
                    new ChecklistItem("Passenger details added (" + people.size() + ")", !people.isEmpty()),
                    new ChecklistItem("Payment method ready (sandbox)", ready),
                    new ChecklistItem("Booking has opened", "OPEN".equals(status)));
            return new PlanResponse(rs.getObject("id", UUID.class), rs.getObject("schedule_id", UUID.class), rs.getString("number"), rs.getString("train_name"),
                    classCode, rs.getString("class_name"),
                    new StopRef(rs.getString("from_code"), rs.getString("from_name"), dep == null ? null : dep.format(HHMM), depDate.toString()),
                    new StopRef(rs.getString("to_code"), rs.getString("to_name"), arr == null ? null : arr.format(HHMM), arrDate.toString()),
                    rs.getString("quota"), people, ready, estimate, opens, now, status, free == null ? 0 : Math.max(0, free), checklist, NOTE);
        }, id, userId).stream().findFirst().orElseThrow(FastPassService::notFound);
    }

    private String json(List<PassengerInput> people) {
        try { return mapper.writeValueAsString(people); } catch (JsonProcessingException e) { throw new IllegalStateException(e); }
    }

    private List<PassengerInput> parse(String json) {
        try { return mapper.readValue(json, new TypeReference<List<PassengerInput>>() {}); } catch (JsonProcessingException e) { throw new IllegalStateException(e); }
    }

    private static ApiException notFound() { return new ApiException(HttpStatus.NOT_FOUND, "PLAN_NOT_FOUND", "We could not find that FastPass plan."); }
}
