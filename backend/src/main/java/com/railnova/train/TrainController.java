package com.railnova.train;

import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/trains")
public class TrainController {
    private final TrainService trains;

    public TrainController(TrainService trains) { this.trains = trains; }

    @GetMapping("/lookup")
    public List<TrainService.LookupDto> lookup(@RequestParam(name = "q", defaultValue = "") String q) { return trains.lookup(q); }

    @GetMapping("/{id}")
    public TrainService.TrainDetail details(@PathVariable UUID id) { return trains.details(id); }

    @GetMapping("/{id}/schedule")
    public TrainService.ScheduleDto schedule(@PathVariable UUID id) { return trains.schedule(id); }
}
