package com.railnova.station;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/stations")
public class StationController {
    private final StationService stations;

    public StationController(StationService stations) { this.stations = stations; }

    @GetMapping("/search")
    public List<StationService.StationDto> search(@RequestParam(name = "q", defaultValue = "") String q) {
        return stations.search(q);
    }
}
