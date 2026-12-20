package com.railnova.train;

import com.railnova.exception.ApiException;
import com.railnova.search.SearchService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class TrainService {
    public record StopDto(int order, String code, String name, String arrival, String departure, int dayOffset, BigDecimal distanceKm) {}
    public record ClassDto(String code, String name, int seats) {}
    public record TrainDetail(UUID id, String number, String name, String trainType, List<StopDto> stops, List<ClassDto> classes, String dataSource) {}
    public record RunDate(String date, String status) {}
    public record ScheduleDto(UUID trainId, String number, String name, List<StopDto> stops, List<RunDate> upcoming, String dataSource) {}
    public record LookupDto(UUID id, String number, String name) {}

    private static final DateTimeFormatter HHMM = DateTimeFormatter.ofPattern("HH:mm");
    private final JdbcTemplate jdbc;

    public TrainService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    private record Basic(UUID id, String number, String name, String type) {}

    private Basic basic(UUID id) {
        return jdbc.query("select id, number, name, train_type from trains where id = ? and active", (rs, i) ->
                new Basic(rs.getObject("id", UUID.class), rs.getString("number"), rs.getString("name"), rs.getString("train_type")), id)
                .stream().findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TRAIN_NOT_FOUND", "We could not find that train."));
    }

    private List<StopDto> stops(UUID trainId) {
        return jdbc.query("""
            select rs.stop_order, s.code, s.name, rs.arrival_time, rs.departure_time, rs.day_offset, rs.distance_km
            from routes r join route_stations rs on rs.route_id = r.id join stations s on s.id = rs.station_id
            where r.train_id = ? order by rs.stop_order
            """, (rs, i) -> new StopDto(rs.getInt("stop_order"), rs.getString("code"), rs.getString("name"),
                format(rs.getObject("arrival_time", LocalTime.class)), format(rs.getObject("departure_time", LocalTime.class)),
                rs.getInt("day_offset"), rs.getBigDecimal("distance_km")), trainId);
    }

    public TrainDetail details(UUID id) {
        Basic b = basic(id);
        List<ClassDto> classes = jdbc.query("""
            select c.code, c.name, tc.seats from train_classes tc join travel_classes c on c.id = tc.travel_class_id
            where tc.train_id = ? order by c.fare_per_km
            """, (rs, i) -> new ClassDto(rs.getString("code"), rs.getString("name"), rs.getInt("seats")), id);
        return new TrainDetail(b.id(), b.number(), b.name(), b.type(), stops(id), classes, SearchService.SOURCE);
    }

    public ScheduleDto schedule(UUID id) {
        Basic b = basic(id);
        LocalDate today = LocalDate.now(SearchService.IST);
        List<RunDate> upcoming = jdbc.query("""
            select run_date, status from schedules where train_id = ? and run_date >= ? order by run_date limit 14
            """, (rs, i) -> new RunDate(rs.getObject("run_date", LocalDate.class).toString(), rs.getString("status")), id, today);
        return new ScheduleDto(b.id(), b.number(), b.name(), stops(id), upcoming, SearchService.SOURCE);
    }

    /** Finds trains by number or by part of the name. */
    public List<LookupDto> lookup(String query) {
        String q = query == null ? "" : query.trim().replaceAll("[%_\\\\]", "");
        if (q.isEmpty()) return List.of();
        if (q.length() > 40) throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_QUERY", "Please enter a shorter train name or number.");
        return jdbc.query("""
            select id, number, name from trains
            where active and (upper(number) like upper(?) || '%' or lower(name) like '%' || lower(?) || '%')
            order by number limit 10
            """, (rs, i) -> new LookupDto(rs.getObject("id", UUID.class), rs.getString("number"), rs.getString("name")), q, q);
    }

    private static String format(LocalTime t) { return t == null ? null : t.format(HHMM); }
}
