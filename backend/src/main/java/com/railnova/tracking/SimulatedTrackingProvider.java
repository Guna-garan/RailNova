package com.railnova.tracking;

import com.railnova.search.SearchService;
import com.railnova.tracking.TrackingCalculator.StopTime;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Moves each train along its own timetable, with a small repeatable delay per run. Always labelled as a simulation. */
@Component
public class SimulatedTrackingProvider implements TrackingProvider {
    private final JdbcTemplate jdbc;

    public SimulatedTrackingProvider(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Override public String mode() { return "SIMULATED"; }

    @Override
    public Optional<TrackingCalculator.Snapshot> snapshot(UUID scheduleId, Instant now) {
        List<StopTime> stops = jdbc.query("""
            select st.code, st.name, st.latitude, st.longitude, rs.arrival_time, rs.departure_time, rs.day_offset, rs.distance_km, sch.run_date
            from schedules sch join route_stations rs on rs.route_id = sch.route_id join stations st on st.id = rs.station_id
            where sch.id = ? order by rs.stop_order
            """, (r, i) -> {
                LocalDate day = r.getObject("run_date", LocalDate.class).plusDays(r.getInt("day_offset"));
                LocalTime arr = r.getObject("arrival_time", LocalTime.class), dep = r.getObject("departure_time", LocalTime.class);
                return new StopTime(r.getString("code"), r.getString("name"), r.getDouble("latitude"), r.getDouble("longitude"),
                        arr == null ? null : ZonedDateTime.of(day, arr, SearchService.IST).toInstant(),
                        dep == null ? null : ZonedDateTime.of(day, dep, SearchService.IST).toInstant(), r.getDouble("distance_km"));
            }, scheduleId);
        if (stops.size() < 2) return Optional.empty();
        int baseDelay = Math.floorMod(scheduleId.hashCode(), 21);   // 0 to 20 minutes, the same every time for the same run
        return Optional.of(TrackingCalculator.compute(stops, baseDelay, now));
    }
}
