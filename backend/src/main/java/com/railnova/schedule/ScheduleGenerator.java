package com.railnova.schedule;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Keeps the next 60 days of schedules and seat inventory in place. Safe to run repeatedly:
 * existing rows are never touched, so seats already sold are never reset.
 */
@Component
public class ScheduleGenerator {
    private static final Logger log = LoggerFactory.getLogger(ScheduleGenerator.class);
    private static final String TODAY_IST = "(now() at time zone 'Asia/Kolkata')::date";
    private final JdbcTemplate jdbc;

    public ScheduleGenerator(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @EventListener(ApplicationReadyEvent.class)
    public void onStart() { generate(); }

    @Scheduled(cron = "0 30 0 * * *", zone = "Asia/Kolkata")
    public void daily() { generate(); }

    public void generate() {
        int schedules = jdbc.update("""
            insert into schedules (train_id, route_id, run_date)
            select t.id, r.id, d::date
            from trains t join routes r on r.train_id = t.id
            cross join generate_series(%1$s::timestamp, (%1$s + 60)::timestamp, interval '1 day') d
            where t.active
            on conflict (train_id, run_date) do nothing
            """.formatted(TODAY_IST));
        int inventory = jdbc.update("""
            insert into journey_inventory (schedule_id, travel_class_id, quota, total_seats)
            select s.id, tc.travel_class_id, q.quota,
                   case when q.quota = 'GENERAL' then tc.seats - tc.seats / 10 else tc.seats / 10 end
            from schedules s
            join train_classes tc on tc.train_id = s.train_id
            cross join (values ('GENERAL'), ('TATKAL')) q(quota)
            where s.run_date >= %s
            on conflict (schedule_id, travel_class_id, quota) do nothing
            """.formatted(TODAY_IST));
        log.info("Schedule generation added {} schedules and {} inventory rows", schedules, inventory);
    }
}
