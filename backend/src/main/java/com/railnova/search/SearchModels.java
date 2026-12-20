package com.railnova.search;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public final class SearchModels {
    private SearchModels() {}

    public record Stop(String code, String name, String time, int dayOffset) {}

    /** Availability and fare here are indicative only; the booking step is the authority. */
    public record ClassOption(String code, String name, int availableSeats, String availability, BigDecimal estimatedFare) {}

    public record TrainResult(UUID trainId, String number, String name, String trainType, UUID scheduleId,
                              Stop departure, Stop arrival, String departureDate, String arrivalDate,
                              int durationMinutes, int distanceKm, List<ClassOption> classes) {}

    public record Response(String journeyDate, String from, String fromName, String to, String toName,
                           int total, int page, int size, List<TrainResult> results, String dataSource) {}
}
