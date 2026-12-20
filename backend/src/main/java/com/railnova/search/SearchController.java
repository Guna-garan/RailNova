package com.railnova.search;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/trains")
public class SearchController {
    private final SearchService search;

    public SearchController(SearchService search) { this.search = search; }

    @GetMapping("/search")
    public SearchModels.Response search(
            @RequestParam String from, @RequestParam String to, @RequestParam String date,
            @RequestParam(required = false) String travelClass,
            @RequestParam(required = false) String departFrom, @RequestParam(required = false) String departTo,
            @RequestParam(defaultValue = "departure") String sort,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return search.search(from, to, date, travelClass, departFrom, departTo, sort, page, size);
    }
}
