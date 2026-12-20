package com.railnova.reservation;

import com.railnova.search.SearchService;
import com.railnova.ticketing.FareConfig;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.Set;
import org.springframework.stereotype.Component;

/** When Tatkal booking opens: the day before travel, at an hour that depends on the class (prototype rule from fare settings). */
@Component
public class TatkalWindow {
    private static final Set<String> AC_CLASSES = Set.of("CC", "3A", "2A", "1A");
    private final FareConfig fares;

    public TatkalWindow(FareConfig fares) { this.fares = fares; }

    public Instant opensAt(LocalDate journeyDate, String classCode) {
        int hour = fares.getInt(AC_CLASSES.contains(classCode.toUpperCase()) ? "TATKAL_OPEN_HOUR_AC" : "TATKAL_OPEN_HOUR_NON_AC");
        return ZonedDateTime.of(journeyDate.minusDays(1), LocalTime.of(hour, 0), SearchService.IST).toInstant();
    }
}
