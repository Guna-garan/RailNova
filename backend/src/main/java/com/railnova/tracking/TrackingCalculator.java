package com.railnova.tracking;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/** Works out where a train is from its timetable and a delay. Pure arithmetic: no database, no clock of its own. */
public final class TrackingCalculator {
    private TrackingCalculator() {}

    public enum Phase { NOT_STARTED, RUNNING, COMPLETED }

    public record StopTime(String code, String name, double lat, double lon, Instant scheduledArrival, Instant scheduledDeparture, double distanceKm) {}

    public record StopState(String code, String name, double distanceKm, Instant scheduledArrival, Instant estimatedArrival,
                            Instant scheduledDeparture, Instant estimatedDeparture, int delayMinutes, String state, double lat, double lon) {}

    /** lastIndex is -1 before the start; nextIndex is -1 after the end. */
    public record Snapshot(Phase phase, int lastIndex, int nextIndex, boolean atStation, double lat, double lon,
                           double progressPercent, int delayMinutes, List<StopState> stops) {}

    /** The delay grows steadily from nothing at the first station to baseDelay at the last. */
    public static int delayAt(int index, int count, int baseDelayMinutes) {
        if (count <= 1) return 0;
        return Math.round((float) baseDelayMinutes * index / (count - 1));
    }

    public static Snapshot compute(List<StopTime> stops, int baseDelayMinutes, Instant now) {
        int n = stops.size();
        Instant[] arr = new Instant[n], dep = new Instant[n];
        int[] delay = new int[n];
        for (int i = 0; i < n; i++) {
            delay[i] = delayAt(i, n, baseDelayMinutes);
            StopTime s = stops.get(i);
            arr[i] = s.scheduledArrival() == null ? null : s.scheduledArrival().plus(Duration.ofMinutes(delay[i]));
            dep[i] = s.scheduledDeparture() == null ? null : s.scheduledDeparture().plus(Duration.ofMinutes(delay[i]));
        }

        Phase phase;
        int last, next;
        boolean at;
        double lat, lon, distance;
        // A timetable may omit the departure at the origin or the arrival at the
        // terminus. Fall back to the other time rather than throwing.
        Instant start = dep[0] != null ? dep[0] : arr[0];
        Instant end = arr[n - 1] != null ? arr[n - 1] : dep[n - 1];
        if (start == null || now.isBefore(start)) {
            phase = Phase.NOT_STARTED; last = -1; next = 0; at = true;
            lat = stops.get(0).lat(); lon = stops.get(0).lon(); distance = 0;
        } else if (end != null && !now.isBefore(end)) {
            phase = Phase.COMPLETED; last = n - 1; next = -1; at = true;
            lat = stops.get(n - 1).lat(); lon = stops.get(n - 1).lon(); distance = stops.get(n - 1).distanceKm();
        } else {
            phase = Phase.RUNNING; last = 0; next = 1; at = false; lat = stops.get(0).lat(); lon = stops.get(0).lon(); distance = 0;
            for (int i = 0; i < n - 1; i++) {
                if (i > 0 && arr[i] != null && dep[i] != null && !now.isBefore(arr[i]) && now.isBefore(dep[i])) {
                    last = i; next = i + 1; at = true;
                    lat = stops.get(i).lat(); lon = stops.get(i).lon(); distance = stops.get(i).distanceKm();
                    break;
                }
                if (dep[i] != null && arr[i + 1] != null && !now.isBefore(dep[i]) && now.isBefore(arr[i + 1])) {
                    double span = Duration.between(dep[i], arr[i + 1]).toMillis();
                    double f = span <= 0 ? 0 : Duration.between(dep[i], now).toMillis() / span;
                    StopTime a = stops.get(i), b = stops.get(i + 1);
                    last = i; next = i + 1; at = false;
                    lat = a.lat() + (b.lat() - a.lat()) * f;
                    lon = a.lon() + (b.lon() - a.lon()) * f;
                    distance = a.distanceKm() + (b.distanceKm() - a.distanceKm()) * f;
                    break;
                }
            }
        }

        List<StopState> states = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            StopTime s = stops.get(i);
            String state;
            if (phase == Phase.NOT_STARTED) state = "UPCOMING";
            else if (phase == Phase.COMPLETED) state = "PASSED";
            else if (i < last || (i == last && !at)) state = "PASSED";
            else if (i == last) state = "CURRENT";
            else state = "UPCOMING";
            states.add(new StopState(s.code(), s.name(), s.distanceKm(), s.scheduledArrival(), arr[i], s.scheduledDeparture(), dep[i], delay[i], state, s.lat(), s.lon()));
        }
        double total = stops.get(n - 1).distanceKm();
        double progress = total <= 0 ? 0 : Math.min(100, Math.max(0, distance / total * 100));
        int currentDelay = phase == Phase.NOT_STARTED ? 0 : delay[Math.max(last, 0)];
        return new Snapshot(phase, last, next, at, lat, lon, progress, currentDelay, states);
    }
}
