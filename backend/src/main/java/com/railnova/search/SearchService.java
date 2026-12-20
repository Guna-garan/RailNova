package com.railnova.search;

import com.railnova.exception.ApiException;
import com.railnova.search.SearchModels.*;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class SearchService {
    public static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    public static final String SOURCE = "Prototype timetable. Sample data, not official railway information.";
    private static final int MAX_DAYS_AHEAD = 60;
    private static final DateTimeFormatter HHMM = DateTimeFormatter.ofPattern("HH:mm");

    private final JdbcTemplate jdbc;
    private final NamedParameterJdbcTemplate named;

    public SearchService(JdbcTemplate jdbc, NamedParameterJdbcTemplate named) {
        this.jdbc = jdbc;
        this.named = named;
    }

    private record Row(UUID trainId, String number, String name, String type, UUID scheduleId,
                       String fromCode, String fromName, String toCode, String toName,
                       LocalTime dep, LocalTime arr, int fromDay, int toDay, BigDecimal distance) {}

    private record ClassRow(UUID scheduleId, String code, String name, BigDecimal perKm, BigDecimal fee, int available) {}

    public Response search(String fromRaw, String toRaw, String dateRaw, String travelClass,
                           String departFrom, String departTo, String sort, int page, int size) {
        String from = code(fromRaw), to = code(toRaw);
        if (from.equals(to)) throw bad("SAME_STATION", "Choose two different stations.");
        LocalDate date = parseDate(dateRaw);
        LocalTime windowStart = parseTime(departFrom), windowEnd = parseTime(departTo);
        int pageSize = Math.min(Math.max(size, 1), 50);
        int pageIndex = Math.max(page, 0);

        Map<String, String> names = new HashMap<>();
        jdbc.query("select code, name from stations where code in (?, ?)", rs -> { names.put(rs.getString(1), rs.getString(2)); }, from, to);
        if (!names.containsKey(from) || !names.containsKey(to)) {
            throw bad("UNKNOWN_STATION", "We could not find one of those stations. Choose a station from the list.");
        }

        List<Row> rows = jdbc.query("""
            select t.id as train_id, t.number, t.name, t.train_type, s.id as schedule_id,
                   fs.code as from_code, fs.name as from_name, ts.code as to_code, ts.name as to_name,
                   f.departure_time, tt.arrival_time, f.day_offset as from_day, tt.day_offset as to_day,
                   (tt.distance_km - f.distance_km) as distance_km
            from route_stations f
            join route_stations tt on tt.route_id = f.route_id and tt.stop_order > f.stop_order
            join routes r on r.id = f.route_id
            join trains t on t.id = r.train_id and t.active
            join stations fs on fs.id = f.station_id
            join stations ts on ts.id = tt.station_id
            join schedules s on s.route_id = r.id and s.run_date = (?::date - f.day_offset::int)
            where fs.code = ? and ts.code = ? and s.status <> 'CANCELLED'
            order by f.departure_time, t.number
            """, (rs, i) -> new Row(
                rs.getObject("train_id", UUID.class), rs.getString("number"), rs.getString("name"), rs.getString("train_type"),
                rs.getObject("schedule_id", UUID.class), rs.getString("from_code"), rs.getString("from_name"),
                rs.getString("to_code"), rs.getString("to_name"),
                rs.getObject("departure_time", LocalTime.class), rs.getObject("arrival_time", LocalTime.class),
                rs.getInt("from_day"), rs.getInt("to_day"), rs.getBigDecimal("distance_km")),
            date, from, to);

        Map<UUID, List<ClassRow>> classesBySchedule = loadClasses(rows.stream().map(Row::scheduleId).toList());

        List<TrainResult> results = new ArrayList<>();
        LocalTime nowTime = LocalTime.now(IST);
        for (Row r : rows) {
            if (!inWindow(r.dep(), windowStart, windowEnd)) continue;
            // A run that has already left its origin today cannot be booked; do not offer a dead end.
            if (date.equals(LocalDate.now(IST)) && r.dep().isBefore(nowTime)) continue;
            List<ClassOption> options = classesBySchedule.getOrDefault(r.scheduleId(), List.of()).stream()
                    .map(c -> new ClassOption(c.code(), c.name(), c.available(), label(c.available()),
                            r.distance().multiply(c.perKm()).add(c.fee()).setScale(0, RoundingMode.HALF_UP)))
                    .toList();
            if (travelClass != null && !travelClass.isBlank()
                    && options.stream().noneMatch(o -> o.code().equalsIgnoreCase(travelClass))) continue;
            int minutes = (r.toDay() * 1440 + r.arr().getHour() * 60 + r.arr().getMinute())
                    - (r.fromDay() * 1440 + r.dep().getHour() * 60 + r.dep().getMinute());
            results.add(new TrainResult(r.trainId(), r.number(), r.name(), r.type(), r.scheduleId(),
                    new Stop(r.fromCode(), r.fromName(), r.dep().format(HHMM), r.fromDay()),
                    new Stop(r.toCode(), r.toName(), r.arr().format(HHMM), r.toDay()),
                    date.toString(), date.plusDays(r.toDay() - r.fromDay()).toString(),
                    minutes, r.distance().intValue(), options));
        }
        if ("duration".equalsIgnoreCase(sort)) results.sort(Comparator.comparingInt(TrainResult::durationMinutes));

        int total = results.size();
        int fromIndex = Math.min(pageIndex * pageSize, total);
        List<TrainResult> pageItems = results.subList(fromIndex, Math.min(fromIndex + pageSize, total));
        return new Response(date.toString(), from, names.get(from), to, names.get(to), total, pageIndex, pageSize, pageItems, SOURCE);
    }

    private Map<UUID, List<ClassRow>> loadClasses(List<UUID> scheduleIds) {
        if (scheduleIds.isEmpty()) return Map.of();
        return named.query("""
            select inv.schedule_id, c.code, c.name, c.fare_per_km, c.reservation_fee,
                   inv.total_seats
                   - coalesce((select count(*) from seat_allocations sa where sa.inventory_id = inv.id), 0)
                   - coalesce((select sum(cardinality(h.seat_numbers)) from seat_holds h
                               where h.inventory_id = inv.id and h.status = 'ACTIVE' and h.expires_at > now()), 0) as available
            from journey_inventory inv join travel_classes c on c.id = inv.travel_class_id
            where inv.schedule_id in (:ids) and inv.quota = 'GENERAL'
            order by c.fare_per_km
            """, new MapSqlParameterSource("ids", scheduleIds), (rs, i) -> new ClassRow(
                rs.getObject("schedule_id", UUID.class), rs.getString("code"), rs.getString("name"),
                rs.getBigDecimal("fare_per_km"), rs.getBigDecimal("reservation_fee"), Math.max(0, rs.getInt("available"))))
            .stream().collect(Collectors.groupingBy(ClassRow::scheduleId, LinkedHashMap::new, Collectors.toList()));
    }

    static String label(int seats) {
        if (seats <= 0) return "Sold out";
        return seats < 30 ? "Few seats left" : "Seats available";
    }

    static boolean inWindow(LocalTime t, LocalTime start, LocalTime end) {
        if (start == null || end == null) return true;
        return start.isAfter(end) ? !t.isBefore(start) || !t.isAfter(end) : !t.isBefore(start) && !t.isAfter(end);
    }

    private static String code(String raw) {
        String c = raw == null ? "" : raw.trim().toUpperCase();
        if (!c.matches("[A-Z]{1,10}")) throw bad("BAD_STATION", "Choose a station from the list.");
        return c;
    }

    private static LocalDate parseDate(String raw) {
        LocalDate d;
        try { d = LocalDate.parse(raw); } catch (DateTimeParseException | NullPointerException e) {
            throw bad("BAD_DATE", "Enter the journey date as year-month-day, for example 2026-12-14.");
        }
        LocalDate today = LocalDate.now(IST);
        if (d.isBefore(today)) throw bad("DATE_IN_PAST", "Choose today or a later date.");
        if (d.isAfter(today.plusDays(MAX_DAYS_AHEAD))) throw bad("DATE_TOO_FAR", "Bookings open up to " + MAX_DAYS_AHEAD + " days ahead.");
        return d;
    }

    private static LocalTime parseTime(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try { return LocalTime.parse(raw, HHMM); } catch (DateTimeParseException e) {
            throw bad("BAD_TIME", "Enter times as hours and minutes, for example 06:30.");
        }
    }

    private static ApiException bad(String code, String message) { return new ApiException(HttpStatus.BAD_REQUEST, code, message); }
}
