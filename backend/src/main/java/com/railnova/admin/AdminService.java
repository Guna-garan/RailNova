package com.railnova.admin;

import com.railnova.admin.AdminModels.*;
import com.railnova.common.AuditService;
import com.railnova.exception.ApiException;
import com.railnova.notification.NotificationService;
import com.railnova.reservation.ReservationModels.PageOf;
import java.lang.management.ManagementFactory;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Back-office operations. Every change is written to the audit log with the administrator who made it. */
@Service
public class AdminService {
    private final JdbcTemplate jdbc;
    private final AuditService audit;
    private final NotificationService notifications;

    public AdminService(JdbcTemplate jdbc, AuditService audit, NotificationService notifications) {
        this.jdbc = jdbc;
        this.audit = audit;
        this.notifications = notifications;
    }

    private static int size(int s) { return Math.min(Math.max(s, 1), 100); }
    private static int page(int p) { return Math.max(p, 0); }

    // ---- overview and health ---------------------------------------------------------------------

    public Map<String, Object> overview() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("users", jdbc.queryForObject("select count(*) from users", Long.class));
        Map<String, Long> byStatus = new LinkedHashMap<>();
        jdbc.query("select status, count(*) from bookings group by status order by status", rs -> { byStatus.put(rs.getString(1), rs.getLong(2)); });
        m.put("bookingsByStatus", byStatus);
        m.put("paymentsPending", jdbc.queryForObject("select count(*) from payments where status in ('PENDING','TIMED_OUT')", Long.class));
        m.put("refundsPending", jdbc.queryForObject("select count(*) from refunds where status = 'PENDING'", Long.class));
        m.put("paidToday", jdbc.queryForObject("select coalesce(sum(amount), 0) from payments where status = 'SUCCEEDED' and created_at >= (now() at time zone 'Asia/Kolkata')::date::timestamp at time zone 'Asia/Kolkata'", BigDecimal.class));
        m.put("activeTrains", jdbc.queryForObject("select count(*) from trains where active", Long.class));
        m.put("mode", "Prototype and sandbox data. No real money is involved.");
        return m;
    }

    public Map<String, Object> health() {
        Map<String, Object> m = new LinkedHashMap<>();
        boolean db;
        try { db = Integer.valueOf(1).equals(jdbc.queryForObject("select 1", Integer.class)); } catch (RuntimeException e) { db = false; }
        m.put("database", db ? "UP" : "DOWN");
        m.put("uptimeMinutes", ManagementFactory.getRuntimeMXBean().getUptime() / 60000);
        m.put("scheduleCoverageUntil", jdbc.queryForObject("select max(run_date) from schedules", LocalDate.class));
        m.put("paymentsWaitingOverFiveMinutes", jdbc.queryForObject("select count(*) from payments where status in ('PENDING','TIMED_OUT') and created_at < now() - interval '5 minutes'", Long.class));
        m.put("refundsPending", jdbc.queryForObject("select count(*) from refunds where status = 'PENDING'", Long.class));
        m.put("activeSeatHolds", jdbc.queryForObject("select count(*) from seat_holds where status = 'ACTIVE' and expires_at > now()", Long.class));
        m.put("failedSignInsLastHour", jdbc.queryForObject("select count(*) from audit_logs where action = 'LOGIN_FAILED' and created_at > now() - interval '1 hour'", Long.class));
        return m;
    }

    // ---- users -----------------------------------------------------------------------------------

    public PageOf<UserRow> users(String q, int page, int size) {
        String like = "%" + (q == null ? "" : q.trim().toLowerCase().replaceAll("[%_\\\\]", "")) + "%";
        Long total = jdbc.queryForObject("select count(*) from users where lower(email) like ? or lower(full_name) like ?", Long.class, like, like);
        List<UserRow> rows = jdbc.query("""
            select u.id, u.email, u.full_name, u.enabled, u.email_verified, u.created_at,
                   (select string_agg(r.name, ',' order by r.name) from user_roles ur join roles r on r.id = ur.role_id where ur.user_id = u.id) as roles
            from users u where lower(u.email) like ? or lower(u.full_name) like ? order by u.created_at desc limit ? offset ?
            """, (rs, i) -> new UserRow(rs.getObject("id", UUID.class), rs.getString("email"), rs.getString("full_name"), rs.getBoolean("enabled"),
                rs.getBoolean("email_verified"), rs.getString("roles"), rs.getObject("created_at", OffsetDateTime.class).toInstant()),
                like, like, size(size), page(page) * size(size));
        return new PageOf<>(rows, page(page), size(size), total == null ? 0 : total);
    }

    @Transactional
    public void setEnabled(UUID adminId, UUID userId, boolean enabled) {
        if (adminId.equals(userId) && !enabled) throw new ApiException(HttpStatus.CONFLICT, "SELF_LOCKOUT", "You cannot turn off your own account.");
        if (jdbc.update("update users set enabled = ?, updated_at = now() where id = ?", enabled, userId) == 0) throw notFound("user");
        if (!enabled) jdbc.update("update refresh_tokens set revoked_at = now() where user_id = ? and revoked_at is null", userId);
        audit.record(adminId, enabled ? "ADMIN_USER_ENABLED" : "ADMIN_USER_DISABLED", "user", userId.toString(), null);
    }

    @Transactional
    public void setRoles(UUID adminId, UUID userId, List<String> roles) {
        if (adminId.equals(userId) && !roles.contains("ADMIN")) throw new ApiException(HttpStatus.CONFLICT, "SELF_DEMOTION", "You cannot remove your own administrator role.");
        Integer exists = jdbc.queryForObject("select count(*) from users where id = ?", Integer.class, userId);
        if (exists == null || exists == 0) throw notFound("user");
        List<String> wanted = roles.stream().distinct().toList();
        List<String> known = jdbc.queryForList("select name from roles", String.class);
        List<String> unknown = wanted.stream().filter((r) -> !known.contains(r)).toList();
        // A typo must not silently strip every role from an account.
        if (!unknown.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST, "UNKNOWN_ROLE", "Unknown role: " + String.join(", ", unknown));
        jdbc.update("delete from user_roles where user_id = ?", userId);
        for (String r : wanted) jdbc.update("insert into user_roles (user_id, role_id) select ?, id from roles where name = ?", userId, r);
        audit.record(adminId, "ADMIN_ROLES_CHANGED", "user", userId + ":" + String.join(",", roles), null);
    }

    // ---- bookings, payments, audit ---------------------------------------------------------------

    public PageOf<BookingRow> bookings(String status, int page, int size) {
        String where = status == null || status.isBlank() ? "" : " where b.status = ?";
        Object[] args = status == null || status.isBlank() ? new Object[0] : new Object[] {status};
        Long total = jdbc.queryForObject("select count(*) from bookings b" + where, Long.class, args);
        Object[] all = java.util.stream.Stream.concat(java.util.Arrays.stream(args), java.util.stream.Stream.of(size(size), page(page) * size(size))).toArray();
        List<BookingRow> rows = jdbc.query("select b.id, b.reference, b.booking_type, b.status, u.email, b.total_amount, b.journey_date, b.created_at from bookings b join users u on u.id = b.user_id"
                + where + " order by b.created_at desc limit ? offset ?", (rs, i) -> new BookingRow(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3), rs.getString(4),
                rs.getString(5), rs.getBigDecimal(6), String.valueOf(rs.getObject(7, LocalDate.class)), rs.getObject(8, OffsetDateTime.class).toInstant()), all);
        return new PageOf<>(rows, page(page), size(size), total == null ? 0 : total);
    }

    public PageOf<PaymentRow> payments(String status, int page, int size) {
        String where = status == null || status.isBlank() ? "" : " where p.status = ?";
        Object[] args = status == null || status.isBlank() ? new Object[0] : new Object[] {status};
        Long total = jdbc.queryForObject("select count(*) from payments p" + where, Long.class, args);
        Object[] all = java.util.stream.Stream.concat(java.util.Arrays.stream(args), java.util.stream.Stream.of(size(size), page(page) * size(size))).toArray();
        List<PaymentRow> rows = jdbc.query("select p.id, p.booking_id, b.reference, p.status, p.amount, p.provider, p.mode, p.created_at from payments p join bookings b on b.id = p.booking_id"
                + where + " order by p.created_at desc limit ? offset ?", (rs, i) -> new PaymentRow(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3),
                rs.getString(4), rs.getBigDecimal(5), rs.getString(6), rs.getString(7), rs.getObject(8, OffsetDateTime.class).toInstant()), all);
        return new PageOf<>(rows, page(page), size(size), total == null ? 0 : total);
    }

    public PageOf<AuditRow> audit(int page, int size) {
        Long total = jdbc.queryForObject("select count(*) from audit_logs", Long.class);
        List<AuditRow> rows = jdbc.query("""
            select a.id, a.created_at, u.email, a.action, a.entity_type, a.entity_id, a.ip_address
            from audit_logs a left join users u on u.id = a.actor_id order by a.id desc limit ? offset ?
            """, (rs, i) -> new AuditRow(rs.getLong(1), rs.getObject(2, OffsetDateTime.class).toInstant(), rs.getString(3), rs.getString(4), rs.getString(5),
                rs.getString(6), rs.getString(7)), size(size), page(page) * size(size));
        return new PageOf<>(rows, page(page), size(size), total == null ? 0 : total);
    }

    // ---- trains, schedules, stations, fares ------------------------------------------------------

    public List<TrainRow> trains() {
        return jdbc.query("select id, number, name, train_type, active from trains order by number",
                (rs, i) -> new TrainRow(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3), rs.getString(4), rs.getBoolean(5)));
    }

    @Transactional
    public void setTrainActive(UUID adminId, UUID trainId, boolean active) {
        if (jdbc.update("update trains set active = ? where id = ?", active, trainId) == 0) throw notFound("train");
        audit.record(adminId, active ? "ADMIN_TRAIN_ENABLED" : "ADMIN_TRAIN_DISABLED", "train", trainId.toString(), null);
    }

    /** Cancels one run of a train. Paid passengers get a full refund; unpaid bookings for it are cancelled. */
    @Transactional
    public int cancelRun(UUID adminId, UUID trainId, LocalDate date) {
        UUID scheduleId = jdbc.queryForList("select id from schedules where train_id = ? and run_date = ? and status <> 'CANCELLED' for update", UUID.class, trainId, date)
                .stream().findFirst().orElseThrow(() -> notFound("run"));
        jdbc.update("update schedules set status = 'CANCELLED' where id = ?", scheduleId);
        List<Object[]> bookings = jdbc.query("select id, status, hold_id from bookings where schedule_id = ? and status in ('CONFIRMED','PAYMENT_PENDING','PENDING') for update",
                (rs, i) -> new Object[] {rs.getObject(1, UUID.class), rs.getString(2), rs.getObject(3, UUID.class)}, scheduleId);
        for (Object[] b : bookings) {
            UUID id = (UUID) b[0];
            jdbc.update("update booking_passengers set seat_status = 'CANCELLED' where booking_id = ?", id);
            if ("CONFIRMED".equals(b[1])) {
                jdbc.update("delete from seat_allocations where booking_passenger_id in (select id from booking_passengers where booking_id = ?)", id);
                UUID payment = jdbc.queryForList("select id from payments where booking_id = ? and status = 'SUCCEEDED' order by created_at desc limit 1", UUID.class, id).stream().findFirst().orElse(null);
                BigDecimal total = jdbc.queryForObject("select total_amount from bookings where id = ?", BigDecimal.class, id);
                jdbc.update("update bookings set status = 'REFUND_PENDING', updated_at = now() where id = ?", id);
                if (payment != null) {
                    UUID c = jdbc.queryForObject("insert into cancellations (booking_id, reason) values (?, ?) returning id", UUID.class, id, "The train run was cancelled");
                    jdbc.update("insert into refunds (cancellation_id, payment_id, amount) values (?, ?, ?)", c, payment, total);
                }
            } else {
                jdbc.update("update bookings set status = 'CANCELLED', updated_at = now() where id = ?", id);
                if (b[2] != null) jdbc.update("update seat_holds set status = 'RELEASED' where id = ? and status = 'ACTIVE'", b[2]);
            }
            notifications.forBooking(id, "TRAIN_CANCELLED", "Your train was cancelled", "The train for booking {ref} was cancelled. Any payment will be refunded in full.");
        }
        audit.record(adminId, "ADMIN_RUN_CANCELLED", "schedule", scheduleId.toString(), null);
        return bookings.size();
    }

    public List<StationRow> stations() {
        return jdbc.query("select code, name, state, latitude, longitude from stations order by name",
                (rs, i) -> new StationRow(rs.getString(1), rs.getString(2), rs.getString(3), rs.getBigDecimal(4), rs.getBigDecimal(5)));
    }

    @Transactional
    public void saveStation(UUID adminId, StationRequest r) {
        String code = r.code().toUpperCase();
        jdbc.update("""
            insert into stations (code, name, state, latitude, longitude) values (?, ?, ?, ?, ?)
            on conflict (code) do update set name = excluded.name, state = excluded.state, latitude = excluded.latitude, longitude = excluded.longitude
            """, code, r.name().trim(), r.state(), r.latitude(), r.longitude());
        audit.record(adminId, "ADMIN_STATION_SAVED", "station", code, null);
    }

    public List<FareRow> fares() {
        return jdbc.query("select config_key, config_value, description from fare_config order by config_key",
                (rs, i) -> new FareRow(rs.getString(1), rs.getBigDecimal(2), rs.getString(3)));
    }

    @Transactional
    public void setFare(UUID adminId, String key, BigDecimal value) {
        if (jdbc.update("update fare_config set config_value = ? where config_key = ?", value, key) == 0) throw notFound("setting");
        audit.record(adminId, "ADMIN_FARE_CHANGED", "fare_config", key + "=" + value, null);
    }

    private static ApiException notFound(String what) { return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "We could not find that " + what + "."); }
}
