package com.railnova.notification;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Reminds passengers about confirmed reserved journeys that leave within the next 24 hours. Once per booking. */
@Component
public class JourneyReminderJob {
    private static final Logger log = LoggerFactory.getLogger(JourneyReminderJob.class);
    private final JdbcTemplate jdbc;

    public JourneyReminderJob(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Scheduled(fixedDelay = 900_000, initialDelay = 120_000)
    public void run() {
        int n = jdbc.update("""
            insert into notifications (user_id, type, title, body, dedupe_key)
            select b.user_id, 'JOURNEY_REMINDER', 'Your journey is coming up',
                   t.name || ' departs from ' || fs.name || ' at ' || to_char(f.departure_time, 'HH24:MI') || '. Booking ' || b.reference || '.',
                   'JOURNEY_REMINDER:' || b.id
            from bookings b
            join schedules s on s.id = b.schedule_id
            join trains t on t.id = s.train_id
            join route_stations f on f.route_id = s.route_id and f.station_id = b.from_station_id
            join stations fs on fs.id = b.from_station_id
            where b.status = 'CONFIRMED' and b.booking_type = 'RESERVED'
              and ((s.run_date + f.day_offset + f.departure_time) at time zone 'Asia/Kolkata') between now() and now() + interval '24 hours'
            on conflict (user_id, dedupe_key) do nothing
            """);
        if (n > 0) log.info("Created {} journey reminders", n);
    }
}
