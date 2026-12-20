package com.railnova.tracking;

import com.railnova.exception.ApiException;
import com.railnova.search.SearchService;
import com.railnova.tracking.TrackingCalculator.Phase;
import com.railnova.tracking.TrackingCalculator.Snapshot;
import com.railnova.tracking.TrackingCalculator.StopState;
import com.railnova.tracking.TrackingModels.*;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class TrackingService {
    static final String SIMULATION_LABEL = "Simulation Mode - Not Live Railway Data";
    static final String SIMULATION_SOURCE = "Simulated from the prototype timetable. Not live railway data.";
    static final String OFFICIAL_LABEL = "Live railway feed";
    static final String OFFICIAL_SOURCE = "Position reported by an authorised operator feed.";
    private static final DateTimeFormatter HHMM = DateTimeFormatter.ofPattern("HH:mm");
    private static final int LIVE_CACHE_SECONDS = 8;

    private final JdbcTemplate jdbc;
    private final Map<String, TrackingProvider> providers = new LinkedHashMap<>();
    private final TrackingProvider preferred;
    private final TrackingProvider simulated;

    private volatile LiveBoard liveCache;
    private volatile long liveCacheAt;

    public TrackingService(JdbcTemplate jdbc, List<TrackingProvider> all, @Value("${railnova.tracking.provider:simulated}") String chosen) {
        this.jdbc = jdbc;
        all.forEach(p -> providers.put(p.mode().toUpperCase(), p));
        this.simulated = providers.get("SIMULATED");
        this.preferred = providers.getOrDefault(chosen == null ? "SIMULATED" : chosen.toUpperCase(), simulated);
    }

    private record Candidate(UUID scheduleId, LocalDate runDate, Resolved resolved) {}
    private record Resolved(Snapshot snapshot, String mode, String modeLabel, String dataSource) {}

    /**
     * Prefers an official position when one is fresh. When the official feed has
     * nothing for this run, the timetable projection is used and labelled as a
     * simulation instead of failing the whole request.
     */
    private Resolved resolve(UUID scheduleId, Instant now) {
        if (preferred != null) {
            var live = preferred.snapshot(scheduleId, now);
            if (live.isPresent()) return labelled(live.get(), preferred.mode());
        }
        if (simulated != null && simulated != preferred) {
            var projected = simulated.snapshot(scheduleId, now);
            if (projected.isPresent()) return labelled(projected.get(), "SIMULATED");
        }
        return null;
    }

    private static Resolved labelled(Snapshot snapshot, String mode) {
        boolean official = "OFFICIAL".equalsIgnoreCase(mode);
        return new Resolved(snapshot, mode, official ? OFFICIAL_LABEL : SIMULATION_LABEL, official ? OFFICIAL_SOURCE : SIMULATION_SOURCE);
    }

    public TrackingResponse current(UUID trainId) {
        var train = jdbc.query("select number, name from trains where id = ? and active", (rs, i) -> new String[] {rs.getString(1), rs.getString(2)}, trainId)
                .stream().findFirst().orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TRAIN_NOT_FOUND", "We could not find that train."));
        Instant now = Instant.now();
        LocalDate today = LocalDate.now(SearchService.IST);

        // A night train may have left yesterday and still be running, so look a day back and a couple ahead.
        List<Candidate> candidates = new ArrayList<>();
        jdbc.query("select id, run_date from schedules where train_id = ? and status <> 'CANCELLED' and run_date between ? and ? order by run_date",
                rs -> {
                    UUID id = rs.getObject("id", UUID.class);
                    Resolved resolved = resolve(id, now);
                    if (resolved != null) candidates.add(new Candidate(id, rs.getObject("run_date", LocalDate.class), resolved));
                }, trainId, today.minusDays(1), today.plusDays(2));

        Candidate pick = candidates.stream().filter(c -> c.resolved().snapshot().phase() == Phase.RUNNING).findFirst()
                .or(() -> candidates.stream().filter(c -> c.resolved().snapshot().phase() == Phase.NOT_STARTED).findFirst())
                .or(() -> candidates.stream().reduce((a, b) -> b))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NO_RUN", "This train has no runs to track right now."));

        Snapshot s = pick.resolved().snapshot();
        List<StopView> stops = new ArrayList<>();
        for (StopState st : s.stops()) {
            stops.add(new StopView(st.code(), st.name(), st.state(), label(st.state()), st.scheduledArrival(), st.estimatedArrival(), st.scheduledDeparture(),
                    st.estimatedDeparture(), st.delayMinutes(), st.lat(), st.lon()));
        }
        StopView last = s.lastIndex() >= 0 ? stops.get(s.lastIndex()) : null;
        StopView next = s.nextIndex() >= 0 ? stops.get(s.nextIndex()) : null;
        String status = s.phase().name();
        String statusLabel = switch (s.phase()) { case NOT_STARTED -> "Has not started yet"; case RUNNING -> "Running"; case COMPLETED -> "Journey completed"; };

        return new TrackingResponse(trainId, train[0], train[1], pick.scheduleId(), pick.runDate().toString(), pick.resolved().mode(),
                pick.resolved().modeLabel(), pick.resolved().dataSource(), status, statusLabel,
                describe(train[1], s, stops, last, next), last, next, s.atStation(), s.delayMinutes(),
                new Position(s.lat(), s.lon()), Math.round(s.progressPercent() * 10) / 10.0, stops, now);
    }

    /** The network-wide board. Cached for a few seconds because every visitor asks for it. */
    public LiveBoard live(int limitRequested) {
        int limit = Math.min(Math.max(limitRequested, 1), 24);
        LiveBoard cached = liveCache;
        if (cached != null && Instant.now().getEpochSecond() - liveCacheAt < LIVE_CACHE_SECONDS) {
            return new LiveBoard(cached.generatedAt(), cached.mode(), cached.modeLabel(), cached.dataSource(), cached.trainsRunning(),
                    cached.trains().stream().limit(limit).toList());
        }

        Instant now = Instant.now();
        LocalDate today = LocalDate.now(SearchService.IST);
        List<LiveTrainView> running = new ArrayList<>();
        List<LiveTrainView> upcoming = new ArrayList<>();
        String[] modes = {null};

        jdbc.query("""
            select s.id, s.run_date, t.id as train_id, t.number, t.name
            from schedules s join trains t on t.id = s.train_id
            where t.active and s.status <> 'CANCELLED' and s.run_date between ? and ?
            order by s.run_date, t.number
            """, rs -> {
                UUID scheduleId = rs.getObject("id", UUID.class);
                Resolved resolved = resolve(scheduleId, now);
                if (resolved == null) return;
                Snapshot snap = resolved.snapshot();
                List<StopState> stops = snap.stops();
                if (stops.isEmpty()) return;

                modes[0] = modes[0] == null ? resolved.mode() : (modes[0].equals(resolved.mode()) ? modes[0] : "MIXED");
                StopState last = snap.lastIndex() >= 0 ? stops.get(snap.lastIndex()) : null;
                StopState next = snap.nextIndex() >= 0 ? stops.get(snap.nextIndex()) : null;
                LiveTrainView view = new LiveTrainView(
                        rs.getObject("train_id", UUID.class), rs.getString("number"), rs.getString("name"),
                        rs.getObject("run_date", LocalDate.class),
                        snap.phase().name(), statusLabel(snap.phase()),
                        stops.get(0).name(), stops.get(stops.size() - 1).name(),
                        last == null ? null : last.name(), next == null ? null : next.name(), snap.atStation(),
                        next == null ? null : next.estimatedArrival(), snap.delayMinutes(),
                        Math.round(snap.progressPercent() * 10) / 10.0, snap.lat(), snap.lon(), now, resolved.mode());

                if (snap.phase() == Phase.RUNNING) running.add(view);
                else if (snap.phase() == Phase.NOT_STARTED) upcoming.add(view);
            }, today.minusDays(1), today.plusDays(1));

        running.sort(Comparator.comparing(LiveTrainView::nextArrival, Comparator.nullsLast(Comparator.naturalOrder())));
        upcoming.sort(Comparator.comparing(LiveTrainView::nextArrival, Comparator.nullsLast(Comparator.naturalOrder())));

        int runningCount = running.size();
        List<LiveTrainView> combined = new ArrayList<>(running);
        for (LiveTrainView v : upcoming) {
            if (combined.size() >= 24) break;
            combined.add(v);
        }
        if (combined.size() > 24) combined = combined.subList(0, 24);

        String mode = modes[0] == null ? "SIMULATED" : modes[0];
        String modeLabel = switch (mode) {
            case "OFFICIAL" -> OFFICIAL_LABEL;
            case "MIXED" -> "Mixed: official positions where available, simulation elsewhere";
            default -> SIMULATION_LABEL;
        };
        String source = switch (mode) {
            case "OFFICIAL" -> OFFICIAL_SOURCE;
            case "MIXED" -> "Some trains report an authorised position; the rest are projected from the prototype timetable.";
            default -> SIMULATION_SOURCE;
        };
        LiveBoard board = new LiveBoard(now, mode, modeLabel, source, runningCount, combined);
        liveCache = board;
        liveCacheAt = now.getEpochSecond();
        return new LiveBoard(board.generatedAt(), board.mode(), board.modeLabel(), board.dataSource(), board.trainsRunning(),
                board.trains().stream().limit(limit).toList());
    }

    public List<HistoryEntry> history(UUID trainId) {
        return jdbc.query("""
            select u.reported_at, l.name as last_name, n.name as next_name, u.delay_minutes, u.latitude, u.longitude, u.source
            from tracking_updates u join schedules s on s.id = u.schedule_id
            left join stations l on l.id = u.last_station_id left join stations n on n.id = u.next_station_id
            where s.train_id = ? order by u.reported_at desc limit 50
            """, (rs, i) -> {
                java.math.BigDecimal lat = rs.getBigDecimal("latitude"), lon = rs.getBigDecimal("longitude");
                return new HistoryEntry(rs.getObject("reported_at", OffsetDateTime.class).toInstant(), rs.getString("last_name"), rs.getString("next_name"),
                        rs.getInt("delay_minutes"), lat == null ? null : lat.doubleValue(), lon == null ? null : lon.doubleValue(), rs.getString("source"));
            }, trainId);
    }

    private static String statusLabel(Phase phase) {
        return switch (phase) { case NOT_STARTED -> "Departing soon"; case RUNNING -> "Running"; case COMPLETED -> "Completed"; };
    }

    private static String label(String state) {
        return switch (state) { case "PASSED" -> "Passed"; case "CURRENT" -> "Train is here now"; default -> "Coming up"; };
    }

    private static String time(Instant i) { return HHMM.format(i.atZone(SearchService.IST)); }

    /** A plain-language summary that tells the whole story without needing the map. */
    private static String describe(String name, Snapshot s, List<StopView> stops, StopView last, StopView next) {
        String first = stops.get(0).name(), end = stops.get(stops.size() - 1).name();
        String late = s.delayMinutes() == 0 ? "on time" : s.delayMinutes() + (s.delayMinutes() == 1 ? " minute late" : " minutes late");
        return switch (s.phase()) {
            case NOT_STARTED -> name + " from " + first + " to " + end + " has not started yet. It is expected to leave " + first + " at "
                    + time(stops.get(0).estimatedDeparture()) + ".";
            case COMPLETED -> name + " has completed its journey and reached " + end + " at " + time(stops.get(stops.size() - 1).estimatedArrival()) + ", " + lateWord(s) + ".";
            case RUNNING -> name + " is " + (s.atStation() ? "at " + last.name() : "between " + last.name() + " and " + next.name()) + ", running " + late
                    + ". Last station: " + last.name() + ". Next station: " + next.name() + ", expected at " + time(next.estimatedArrival()) + ".";
        };
    }

    private static String lateWord(Snapshot s) { return s.delayMinutes() == 0 ? "on time" : s.delayMinutes() + " minutes late"; }
}
