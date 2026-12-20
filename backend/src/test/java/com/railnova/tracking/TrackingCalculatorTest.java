package com.railnova.tracking;

import static org.junit.jupiter.api.Assertions.*;

import com.railnova.tracking.TrackingCalculator.Phase;
import com.railnova.tracking.TrackingCalculator.Snapshot;
import com.railnova.tracking.TrackingCalculator.StopTime;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

class TrackingCalculatorTest {
    private static final Instant T10 = Instant.parse("2030-01-15T10:00:00Z");

    private static Instant at(int minutesAfterTen) { return T10.plusSeconds(minutesAfterTen * 60L); }

    /** A at 10:00, B 11:00 to 11:10, C at 12:00. Latitudes 0, 1, 2 make positions easy to read. */
    private static final List<StopTime> STOPS = List.of(
            new StopTime("A", "Alpha", 0, 0, null, at(0), 0),
            new StopTime("B", "Beta", 1, 1, at(60), at(70), 100),
            new StopTime("C", "Gamma", 2, 2, at(120), null, 200));

    @Test
    void delayGrowsSteadilyFromNothingToTheFullAmount() {
        assertEquals(0, TrackingCalculator.delayAt(0, 3, 10));
        assertEquals(5, TrackingCalculator.delayAt(1, 3, 10));
        assertEquals(10, TrackingCalculator.delayAt(2, 3, 10));
        assertEquals(0, TrackingCalculator.delayAt(0, 1, 10));
    }

    @Test
    void beforeDepartureTheTrainWaitsAtTheFirstStation() {
        Snapshot s = TrackingCalculator.compute(STOPS, 0, at(-30));
        assertEquals(Phase.NOT_STARTED, s.phase());
        assertEquals(-1, s.lastIndex());
        assertEquals(0, s.nextIndex());
        assertEquals(0, s.lat(), 1e-9);
        assertTrue(s.stops().stream().allMatch(st -> st.state().equals("UPCOMING")));
    }

    @Test
    void betweenStationsThePositionIsInterpolated() {
        Snapshot s = TrackingCalculator.compute(STOPS, 0, at(30));          // halfway from A (10:00) to B (11:00)
        assertEquals(Phase.RUNNING, s.phase());
        assertFalse(s.atStation());
        assertEquals(0, s.lastIndex());
        assertEquals(1, s.nextIndex());
        assertEquals(0.5, s.lat(), 1e-6);
        assertEquals(25.0, s.progressPercent(), 1e-6);
        assertEquals("PASSED", s.stops().get(0).state());
        assertEquals("UPCOMING", s.stops().get(1).state());
    }

    @Test
    void whileStoppedAtAStationTheTrainIsThere() {
        Snapshot s = TrackingCalculator.compute(STOPS, 0, at(65));          // B arrives 11:00, leaves 11:10
        assertTrue(s.atStation());
        assertEquals(1, s.lastIndex());
        assertEquals(1.0, s.lat(), 1e-9);
        assertEquals("CURRENT", s.stops().get(1).state());
        assertEquals("PASSED", s.stops().get(0).state());
        assertEquals("UPCOMING", s.stops().get(2).state());
    }

    @Test
    void afterTheLastArrivalTheJourneyIsComplete() {
        Snapshot s = TrackingCalculator.compute(STOPS, 0, at(130));
        assertEquals(Phase.COMPLETED, s.phase());
        assertEquals(-1, s.nextIndex());
        assertEquals(2.0, s.lat(), 1e-9);
        assertEquals(100.0, s.progressPercent(), 1e-9);
        assertTrue(s.stops().stream().allMatch(st -> st.state().equals("PASSED")));
    }

    @Test
    void aDelayPushesEveryEstimateLaterAndIsReportedAtTheLastStation() {
        Snapshot s = TrackingCalculator.compute(STOPS, 10, at(30));
        assertEquals(at(65), s.stops().get(1).estimatedArrival());          // 11:00 scheduled + 5 minutes
        assertEquals(at(130), s.stops().get(2).estimatedArrival());         // 12:00 scheduled + 10 minutes
        assertEquals(0, s.delayMinutes());                                   // still at the first station's delay
        // With the delay, at 12:05 the train has not arrived yet; without it, it would already be complete.
        assertEquals(Phase.RUNNING, TrackingCalculator.compute(STOPS, 10, at(125)).phase());
        assertEquals(Phase.COMPLETED, TrackingCalculator.compute(STOPS, 0, at(125)).phase());
    }
}
