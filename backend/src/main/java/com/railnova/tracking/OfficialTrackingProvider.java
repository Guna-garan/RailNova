package com.railnova.tracking;

import com.railnova.search.SearchService;
import com.railnova.tracking.TrackingCalculator.Phase;
import com.railnova.tracking.TrackingCalculator.Snapshot;
import com.railnova.tracking.TrackingCalculator.StopState;
import com.railnova.tracking.TrackingCalculator.StopTime;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Reads real positions pushed by an authorised operator feed (see the ingest
 * endpoint). A position is trusted for ten minutes; after that the caller falls
 * back to the labelled timetable projection rather than showing a stale train.
 */
@Component
public class OfficialTrackingProvider implements TrackingProvider {
    static final int FRESH_MINUTES = 10;
    private final JdbcTemplate jdbc;

    public OfficialTrackingProvider(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Override public String mode() { return "OFFICIAL"; }

    private record Fix(double lat, double lon, int delay, boolean atStation, String lastCode, String nextCode, Instant reportedAt) {}

    @Override
    public Optional<Snapshot> snapshot(UUID scheduleId, Instant now) {
        Optional<Fix> found = jdbc.query("""
            select p.latitude, p.longitude, p.delay_minutes, p.at_station, ls.code as last_code, ns.code as next_code, p.reported_at
            from live_train_positions p
            left join stations ls on ls.id = p.last_station_id
            left join stations ns on ns.id = p.next_station_id
            where p.schedule_id = ? and p.reported_at > now() - interval '%d minutes' and p.reported_at <= now() + interval '2 minutes'
            order by p.reported_at desc limit 1
            """.formatted(FRESH_MINUTES), (rs, i) -> new Fix(
                rs.getBigDecimal("latitude").doubleValue(), rs.getBigDecimal("longitude").doubleValue(),
                rs.getInt("delay_minutes"), rs.getBoolean("at_station"), rs.getString("last_code"), rs.getString("next_code"),
                rs.getObject("reported_at", java.time.OffsetDateTime.class).toInstant()), scheduleId)
            .stream().findFirst();
        if (found.isEmpty()) return Optional.empty();
        Fix fix = found.get();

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

        int lastIdx = indexOf(stops, fix.lastCode());
        int nextIdx = indexOf(stops, fix.nextCode());
        if (nextIdx >= 0 && lastIdx < 0) lastIdx = nextIdx - 1;
        if (lastIdx >= 0 && nextIdx < 0) nextIdx = Math.min(lastIdx + 1, stops.size() - 1);
        if (lastIdx < 0) lastIdx = 0;
        if (nextIdx < 0) nextIdx = Math.min(lastIdx + 1, stops.size() - 1);

        double total = stops.get(stops.size() - 1).distanceKm();
        double travelled;
        if (fix.atStation() || lastIdx == nextIdx) {
            travelled = stops.get(lastIdx).distanceKm();
        } else {
            travelled = interpolate(stops.get(lastIdx), stops.get(nextIdx), fix.lat(), fix.lon());
        }
        double progress = total <= 0 ? 0 : Math.min(100, Math.max(0, travelled / total * 100));

        List<StopState> states = new ArrayList<>();
        for (int i = 0; i < stops.size(); i++) {
            StopTime s = stops.get(i);
            String state;
            if (i < lastIdx) state = "PASSED";
            else if (i == lastIdx) state = fix.atStation() ? "CURRENT" : "PASSED";
            else state = "UPCOMING";
            states.add(new StopState(s.code(), s.name(), s.distanceKm(), s.scheduledArrival(),
                    plus(s.scheduledArrival(), fix.delay()), s.scheduledDeparture(), plus(s.scheduledDeparture(), fix.delay()),
                    fix.delay(), state, s.lat(), s.lon()));
        }
        return Optional.of(new Snapshot(Phase.RUNNING, lastIdx, nextIdx, fix.atStation(), fix.lat(), fix.lon(), progress, fix.delay(), states));
    }

    private static Instant plus(Instant base, int minutes) { return base == null ? null : base.plusSeconds(minutes * 60L); }

    private static int indexOf(List<StopTime> stops, String code) {
        if (code == null) return -1;
        for (int i = 0; i < stops.size(); i++) if (stops.get(i).code().equalsIgnoreCase(code)) return i;
        return -1;
    }

    /** Fraction of the straight line between two stops, clamped to the segment. */
    private static double interpolate(StopTime a, StopTime b, double lat, double lon) {
        double dx = b.lon() - a.lon(), dy = b.lat() - a.lat();
        double len = dx * dx + dy * dy;
        if (len <= 1e-9) return a.distanceKm();
        double f = ((lon - a.lon()) * dx + (lat - a.lat()) * dy) / len;
        f = Math.max(0, Math.min(1, f));
        return a.distanceKm() + (b.distanceKm() - a.distanceKm()) * f;
    }

    /** Keeps the telemetry table small; called by the retention job. */
    public int prune(int days) {
        return jdbc.update("delete from live_train_positions where reported_at < now() - interval '%d days'".formatted(Math.max(1, days)));
    }

    // Keeps BigDecimal import meaningful for older JDBC drivers that return numerics.
    @SuppressWarnings("unused")
    private static double decimal(BigDecimal value) { return value == null ? 0 : value.doubleValue(); }
}
