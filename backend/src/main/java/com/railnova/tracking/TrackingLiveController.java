package com.railnova.tracking;

import com.railnova.tracking.TrackingModels.IngestRequest;
import com.railnova.tracking.TrackingModels.IngestResponse;
import com.railnova.tracking.TrackingModels.LiveBoard;
import org.springframework.web.bind.annotation.*;

/**
 * The public half of tracking. GET is open to every visitor; ingest requires the
 * deployment's tracking key, checked inside the service, so the public surface
 * can never be written to anonymously.
 */
@RestController
@RequestMapping("/api/v1/tracking")
public class TrackingLiveController {
    private final TrackingService tracking;
    private final TelemetryIngestService ingest;

    public TrackingLiveController(TrackingService tracking, TelemetryIngestService ingest) {
        this.tracking = tracking;
        this.ingest = ingest;
    }

    @GetMapping("/live")
    public LiveBoard live(@RequestParam(defaultValue = "8") int limit) { return tracking.live(limit); }

    @PostMapping("/ingest")
    public IngestResponse ingest(@RequestHeader(name = "X-Tracking-Key", required = false) String key,
                                 @RequestBody IngestRequest request) {
        return ingest.ingest(key, request);
    }
}
