package com.railnova.tracking;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class TrackingModels {
    private TrackingModels() {}

    public record StopView(String code, String name, String state, String stateLabel, Instant scheduledArrival, Instant estimatedArrival,
                           Instant scheduledDeparture, Instant estimatedDeparture, int delayMinutes, double latitude, double longitude) {}

    public record Position(double latitude, double longitude) {}

    public record TrackingResponse(UUID trainId, String trainNumber, String trainName, UUID scheduleId, String runDate, String mode, String modeLabel,
                                   String dataSource, String status, String statusLabel, String description, StopView lastStation, StopView nextStation,
                                   boolean atStation, int delayMinutes, Position position, double progressPercent, List<StopView> stops, Instant lastUpdated) {}

    public record HistoryEntry(Instant reportedAt, String lastStation, String nextStation, int delayMinutes, Double latitude, Double longitude, String source) {}

    /** One row of the network-wide live board. */
    public record LiveTrainView(UUID trainId, String trainNumber, String trainName, LocalDate runDate, String status, String statusLabel,
                                String fromName, String toName, String lastStation, String nextStation, boolean atStation,
                                Instant nextArrival, int delayMinutes, double progressPercent, double latitude, double longitude,
                                Instant updatedAt, String mode) {}

    public record LiveBoard(Instant generatedAt, String mode, String modeLabel, String dataSource, int trainsRunning, List<LiveTrainView> trains) {}

    /** A position pushed by an authorised operator feed. Times are UTC. */
    public record IngestRequest(String trainNumber, LocalDate runDate, Double latitude, Double longitude, Integer delayMinutes,
                                Boolean atStation, String lastStationCode, String nextStationCode, Instant reportedAt, String source) {}

    public record IngestResponse(UUID id, UUID scheduleId, Instant receivedAt) {}
}
