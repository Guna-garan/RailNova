package com.railnova.tracking;

import com.railnova.tracking.TrackingModels.*;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/tracking/trains")
public class TrackingController {
    private final TrackingService tracking;

    public TrackingController(TrackingService tracking) { this.tracking = tracking; }

    @GetMapping("/{trainId}")
    public TrackingResponse current(@PathVariable UUID trainId) { return tracking.current(trainId); }

    @GetMapping("/{trainId}/history")
    public List<HistoryEntry> history(@PathVariable UUID trainId) { return tracking.history(trainId); }
}
