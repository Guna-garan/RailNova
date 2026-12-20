package com.railnova.tracking;

import com.railnova.exception.ApiException;
import com.railnova.tracking.TrackingModels.IngestRequest;
import com.railnova.tracking.TrackingModels.IngestResponse;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Accepts positions pushed by an authorised operator feed or onboard device.
 * This is the only write path for live positions, so the public GET endpoints
 * stay read-only. The ingest key is optional: when it is not configured the
 * endpoint reports that ingestion is disabled instead of accepting open writes.
 */
@Service
public class TelemetryIngestService {
    private final JdbcTemplate jdbc;
    private final String ingestKey;

    public TelemetryIngestService(JdbcTemplate jdbc, @Value("${railnova.tracking.ingest-key:}") String ingestKey) {
        this.jdbc = jdbc;
        this.ingestKey = ingestKey == null ? "" : ingestKey.trim();
    }

    public IngestResponse ingest(String providedKey, IngestRequest request) {
        requireKey(providedKey);
        validate(request);

        LocalDate runDate = request.runDate();
        UUID scheduleId = jdbc.query("""
            select s.id from schedules s join trains t on t.id = s.train_id
            where t.number = ? and s.run_date = ? and s.status <> 'CANCELLED'
            order by s.id limit 1
            """, (rs, i) -> rs.getObject(1, UUID.class), request.trainNumber().trim(), runDate)
                .stream().findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "RUN_NOT_FOUND",
                        "No active run of that train was found for the reported date."));

        UUID lastId = stationId(request.lastStationCode());
        UUID nextId = stationId(request.nextStationCode());
        Instant reportedAt = request.reportedAt() == null ? Instant.now() : request.reportedAt();
        String source = request.source() == null || request.source().isBlank() ? "OFFICIAL" : request.source().trim().toUpperCase();

        BigDecimal lat = BigDecimal.valueOf(request.latitude()).setScale(6, RoundingMode.HALF_UP);
        BigDecimal lon = BigDecimal.valueOf(request.longitude()).setScale(6, RoundingMode.HALF_UP);
        int delay = request.delayMinutes() == null ? 0 : request.delayMinutes();
        boolean atStation = Boolean.TRUE.equals(request.atStation());

        UUID id = jdbc.queryForObject("""
            insert into live_train_positions
                (schedule_id, latitude, longitude, delay_minutes, at_station, last_station_id, next_station_id, source, reported_at)
            values (?, ?, ?, ?, ?, ?, ?, ?, ?)
            returning id
            """, (rs, i) -> rs.getObject(1, UUID.class),
                scheduleId, lat, lon, delay, atStation, lastId, nextId, source, Timestamp.from(reportedAt));

        // Keep a trail for the history endpoint, at most one row per minute per run.
        jdbc.update("""
            insert into tracking_updates (schedule_id, last_station_id, next_station_id, delay_minutes, latitude, longitude, source)
            select ?, ?, ?, ?, ?, ?, ?
            where not exists (select 1 from tracking_updates where schedule_id = ? and reported_at > now() - interval '60 seconds')
            """, scheduleId, lastId, nextId, delay, lat, lon, source, scheduleId);

        return new IngestResponse(id, scheduleId, Instant.now());
    }

    private void requireKey(String provided) {
        if (ingestKey.isEmpty()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "INGEST_DISABLED",
                    "Live position ingestion is not enabled on this deployment.");
        }
        byte[] expected = ingestKey.getBytes(StandardCharsets.UTF_8);
        byte[] actual = provided == null ? new byte[0] : provided.getBytes(StandardCharsets.UTF_8);
        if (!MessageDigest.isEqual(expected, actual)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "BAD_INGEST_KEY", "The tracking key is not valid.");
        }
    }

    private static void validate(IngestRequest r) {
        if (r == null) throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_POSITION", "A position body is required.");
        if (r.trainNumber() == null || r.trainNumber().isBlank())
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_POSITION", "trainNumber is required.");
        if (r.runDate() == null)
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_POSITION", "runDate is required (YYYY-MM-DD).");
        if (r.latitude() == null || r.latitude() < -90 || r.latitude() > 90)
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_POSITION", "latitude must be between -90 and 90.");
        if (r.longitude() == null || r.longitude() < -180 || r.longitude() > 180)
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_POSITION", "longitude must be between -180 and 180.");
        if (r.delayMinutes() != null && (r.delayMinutes() < 0 || r.delayMinutes() > 720))
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_POSITION", "delayMinutes must be between 0 and 720.");
    }

    private UUID stationId(String code) {
        if (code == null || code.isBlank()) return null;
        List<UUID> found = jdbc.query("select id from stations where code = ? limit 1",
                (rs, i) -> rs.getObject(1, UUID.class), code.trim());
        return found.isEmpty() ? null : found.get(0);
    }
}
