package com.railnova.notification;

import com.railnova.reservation.ReservationModels.PageOf;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** In-app notifications. A dedupe key makes sure the same event is never announced twice. */
@Service
public class NotificationService {
    public record NotificationDto(UUID id, String type, String title, String body, boolean read, java.time.Instant createdAt) {}

    private final JdbcTemplate jdbc;

    public NotificationService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public void notify(UUID userId, String type, String title, String body, String dedupeKey) {
        jdbc.update("insert into notifications (user_id, type, title, body, dedupe_key) values (?,?,?,?,?) on conflict (user_id, dedupe_key) do nothing",
                userId, type, title, body, dedupeKey);
    }

    /** Notifies the owner of a booking. "{ref}" in the text is replaced by the booking reference. */
    public void forBooking(UUID bookingId, String type, String title, String body) {
        jdbc.update("""
            insert into notifications (user_id, type, title, body, dedupe_key)
            select user_id, ?, ?, replace(?, '{ref}', reference), ? || ':' || id from bookings where id = ?
            on conflict (user_id, dedupe_key) do nothing
            """, type, title, body, type, bookingId);
    }

    public PageOf<NotificationDto> list(UUID userId, boolean unreadOnly, int page, int size) {
        int pageSize = Math.min(Math.max(size, 1), 50), pageIndex = Math.max(page, 0);
        String where = " where user_id = ?" + (unreadOnly ? " and read_at is null" : "");
        Long total = jdbc.queryForObject("select count(*) from notifications" + where, Long.class, userId);
        List<NotificationDto> items = jdbc.query("select id, type, title, body, read_at, created_at from notifications" + where
                + " order by created_at desc limit ? offset ?", (rs, i) -> new NotificationDto(rs.getObject("id", UUID.class), rs.getString("type"),
                rs.getString("title"), rs.getString("body"), rs.getObject("read_at", OffsetDateTime.class) != null,
                rs.getObject("created_at", OffsetDateTime.class).toInstant()), userId, pageSize, pageIndex * pageSize);
        return new PageOf<>(items, pageIndex, pageSize, total == null ? 0 : total);
    }

    public int unreadCount(UUID userId) {
        Integer n = jdbc.queryForObject("select count(*) from notifications where user_id = ? and read_at is null", Integer.class, userId);
        return n == null ? 0 : n;
    }

    /** Returns false when the notification is not yours (or does not exist). */
    public boolean markRead(UUID userId, UUID id) {
        return jdbc.update("update notifications set read_at = coalesce(read_at, now()) where id = ? and user_id = ?", id, userId) > 0;
    }

    public void markAllRead(UUID userId) {
        jdbc.update("update notifications set read_at = now() where user_id = ? and read_at is null", userId);
    }
}
