package com.railnova.tracking;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/** A source of train positions. Simulated data and (when authorised) official data both sit behind this. */
public interface TrackingProvider {
    /** "SIMULATED" or "OFFICIAL". */
    String mode();

    /** Empty when this source cannot answer, for example official tracking that is not connected. */
    Optional<TrackingCalculator.Snapshot> snapshot(UUID scheduleId, Instant now);
}
