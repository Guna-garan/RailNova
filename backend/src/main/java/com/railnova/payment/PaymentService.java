package com.railnova.payment;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.railnova.common.AuditService;
import com.railnova.exception.ApiException;
import com.railnova.payment.PaymentModels.PaymentResponse;
import com.railnova.reservation.ReservationService;
import com.railnova.ticketing.FareConfig;
import com.railnova.ticketing.TicketBookingService;
import com.railnova.ticketing.TicketService;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Payments are kept apart from bookings on purpose. A payment that succeeded does NOT by itself confirm a booking:
 * the booking is confirmed only if its seats or ticket can still be honoured. If not, the money is refunded.
 */
@Service
public class PaymentService {
    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);
    private static final String MODE_LABEL = "Sandbox payment. No real money is used.";
    private static final Map<String, String> LABELS = Map.of("INITIATED", "Starting", "PENDING", "Being verified", "SUCCEEDED", "Paid",
            "FAILED", "Failed", "TIMED_OUT", "No answer yet", "REFUNDED", "Refunded");
    private static final String OPEN = "('INITIATED','PENDING','TIMED_OUT')";

    enum Applied { APPLIED, DUPLICATE, IGNORED }

    private final JdbcTemplate jdbc;
    private final PaymentProvider provider;
    private final SandboxPaymentProvider sandbox;
    private final WebhookSigner signer;
    private final ReservationService reservations;
    private final TicketBookingService ticketBookings;
    private final TicketService tickets;
    private final RefundService refunds;
    private final FareConfig fares;
    private final AuditService audit;
    private final com.railnova.notification.NotificationService notifications;
    private final ObjectMapper mapper;
    private final TransactionTemplate tx;
    private final boolean sandboxEnabled;

    public PaymentService(JdbcTemplate jdbc, PaymentProvider provider, SandboxPaymentProvider sandbox, WebhookSigner signer,
                          ReservationService reservations, TicketBookingService ticketBookings, TicketService tickets, RefundService refunds,
                          FareConfig fares, AuditService audit, com.railnova.notification.NotificationService notifications, ObjectMapper mapper, PlatformTransactionManager tm,
                          @Value("${railnova.payment.sandbox-enabled}") boolean sandboxEnabled) {
        this.jdbc = jdbc; this.provider = provider; this.sandbox = sandbox; this.signer = signer; this.reservations = reservations;
        this.ticketBookings = ticketBookings; this.tickets = tickets; this.refunds = refunds; this.fares = fares; this.audit = audit; this.notifications = notifications;
        this.mapper = mapper; this.tx = new TransactionTemplate(tm); this.sandboxEnabled = sandboxEnabled;
    }

    // ---- starting a payment ---------------------------------------------------------------------

    @Transactional
    public PaymentResponse create(UUID userId, UUID bookingId, String key) {
        // Lock the booking so two simultaneous payment attempts for it are handled one after the other.
        var b = jdbc.query("select status, total_amount, hold_id from bookings where id = ? and user_id = ? for update",
                (rs, i) -> new Object[] {rs.getString("status"), rs.getBigDecimal("total_amount"), rs.getObject("hold_id", UUID.class)}, bookingId, userId)
                .stream().findFirst().orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "BOOKING_NOT_FOUND", "We could not find that booking."));

        List<UUID> same = jdbc.queryForList("select id from payments where idempotency_key = ? and booking_id = ?", UUID.class, key, bookingId);
        if (!same.isEmpty()) return view(same.get(0), userId);

        Integer paid = jdbc.queryForObject("select count(*) from payments where booking_id = ? and status in ('SUCCEEDED','REFUNDED')", Integer.class, bookingId);
        if (paid != null && paid > 0) throw new ApiException(HttpStatus.CONFLICT, "ALREADY_PAID", "This booking has already been paid for.");
        Integer open = jdbc.queryForObject("select count(*) from payments where booking_id = ? and status in " + OPEN, Integer.class, bookingId);
        if (open != null && open > 0) {
            throw new ApiException(HttpStatus.CONFLICT, "PAYMENT_IN_PROGRESS",
                    "A payment for this booking is still being verified. Please check its status before paying again.");
        }
        if (!"PAYMENT_PENDING".equals(b[0])) throw new ApiException(HttpStatus.CONFLICT, "NOT_PAYABLE", "This booking can no longer be paid.");
        UUID holdId = (UUID) b[2];
        if (holdId != null) {
            Boolean live = jdbc.queryForObject("select status = 'ACTIVE' and expires_at > now() from seat_holds where id = ?", Boolean.class, holdId);
            if (!Boolean.TRUE.equals(live)) throw new ApiException(HttpStatus.CONFLICT, "SEATS_RELEASED", "Your seats were released before payment. Please search again.");
        }

        // Starting to pay buys more time: the seats stay held while the payment is checked.
        int window = fares.getInt("PAYMENT_WINDOW_MINUTES");
        jdbc.update("update bookings set payment_deadline = greatest(coalesce(payment_deadline, now()), now() + (? * interval '1 minute')) where id = ?", window, bookingId);
        if (holdId != null) jdbc.update("update seat_holds set expires_at = greatest(expires_at, now() + (? * interval '1 minute')) where id = ? and status = 'ACTIVE'", window, holdId);

        BigDecimal amount = (BigDecimal) b[1];
        String reference = provider.initiate(amount, "INR", key);
        UUID id = jdbc.queryForObject("""
            insert into payments (booking_id, provider, mode, provider_reference, amount, status, idempotency_key)
            values (?, ?, 'SANDBOX', ?, ?, 'PENDING', ?) returning id
            """, UUID.class, bookingId, provider.name(), reference, amount, key);
        audit.record(userId, "PAYMENT_STARTED", "payment", String.valueOf(id), null);
        return view(id, userId);
    }

    @Transactional(readOnly = true)
    public PaymentResponse get(UUID userId, UUID paymentId) { return view(paymentId, userId); }

    @Transactional(readOnly = true)
    public PaymentResponse latestForBooking(UUID userId, UUID bookingId) {
        UUID id = jdbc.queryForList("""
            select p.id from payments p join bookings b on b.id = p.booking_id
            where p.booking_id = ? and b.user_id = ? order by p.created_at desc limit 1
            """, UUID.class, bookingId, userId).stream().findFirst()
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PAYMENT_NOT_FOUND", "No payment has been started for this booking."));
        return view(id, userId);
    }

    // ---- checking and finishing ------------------------------------------------------------------

    /** The passenger asks "what happened to my payment?". We ask the gateway instead of guessing. */
    public PaymentResponse verify(UUID userId, UUID paymentId) {
        view(paymentId, userId); // ownership check
        reconcile(paymentId);
        refunds.processPending();
        return view(paymentId, userId);
    }

    /** Sandbox only: plays the part of the gateway so every outcome can be tried, including a lost callback. */
    public PaymentResponse sandboxComplete(UUID userId, UUID paymentId, String outcome) {
        if (!sandboxEnabled) throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "We could not find that page.");
        PaymentResponse p = view(paymentId, userId);
        if (!List.of("PENDING", "TIMED_OUT").contains(p.status())) {
            throw new ApiException(HttpStatus.CONFLICT, "ALREADY_DECIDED", "This payment has already been decided.");
        }
        boolean success = !"FAILURE".equals(outcome);
        sandbox.recordOutcome(p.providerReference(), success);
        if (!"NO_CALLBACK".equals(outcome)) {
            // Deliver the result the way a real gateway would: a signed callback through the same entry point.
            Map<String, Object> event = new LinkedHashMap<>();
            event.put("eventId", "evt_" + java.util.UUID.randomUUID());
            event.put("type", success ? "payment.succeeded" : "payment.failed");
            event.put("providerReference", p.providerReference());
            event.put("amount", p.amount());
            event.put("currency", p.currency());
            try {
                String body = mapper.writeValueAsString(event);
                handleWebhook(body, signer.sign(body));
            } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
                throw new IllegalStateException(e);
            }
        }
        return view(paymentId, userId);
    }

    /** Entry point for gateway callbacks. Anything without a valid signature, or for the wrong amount, is rejected. */
    public String handleWebhook(String body, String signature) {
        if (!signer.verify(body, signature)) throw new ApiException(HttpStatus.UNAUTHORIZED, "BAD_SIGNATURE", "The signature could not be verified.");
        JsonNode n;
        try { n = mapper.readTree(body); } catch (java.io.IOException e) { throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_PAYLOAD", "We could not read that callback."); }
        String eventId = text(n, "eventId"), type = text(n, "type"), ref = text(n, "providerReference");
        if (eventId == null || type == null || ref == null || !n.hasNonNull("amount")) throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_PAYLOAD", "The callback is missing details.");
        BigDecimal amount = n.get("amount").decimalValue();

        UUID paymentId = jdbc.queryForList("select id from payments where provider_reference = ?", UUID.class, ref).stream().findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "UNKNOWN_PAYMENT", "That payment is not known."));
        Applied result = tx.execute(s -> applyOutcome(paymentId, "payment.succeeded".equals(type), eventId, type, body, amount));
        refunds.processPending();
        return result == null ? Applied.IGNORED.name() : result.name();
    }

    /** Asks the gateway about one payment and applies the answer. Used by the passenger and by the background job. */
    void reconcile(UUID paymentId) {
        tx.executeWithoutResult(s -> {
            var row = jdbc.query("select status, provider_reference, amount, created_at from payments where id = ? for update",
                    (rs, i) -> new Object[] {rs.getString(1), rs.getString(2), rs.getBigDecimal(3), rs.getObject(4, OffsetDateTime.class).toInstant()}, paymentId)
                    .stream().findFirst().orElse(null);
            if (row == null || !List.of("PENDING", "TIMED_OUT", "INITIATED").contains(row[0])) return;
            PaymentProvider.ProviderState state = provider.status((String) row[1]);
            Duration age = Duration.between((Instant) row[3], Instant.now());
            String eventId = "reconcile:" + paymentId + ":" + state;
            switch (state) {
                case SUCCEEDED -> applyOutcome(paymentId, true, eventId, "reconciliation.succeeded", "{\"source\":\"reconciliation\"}", (BigDecimal) row[2]);
                case FAILED -> applyOutcome(paymentId, false, eventId, "reconciliation.failed", "{\"source\":\"reconciliation\"}", (BigDecimal) row[2]);
                case PENDING, UNKNOWN -> {
                    // No answer is not the same as failure: we only say "still waiting", and never invite a second payment.
                    long limit = state == PaymentProvider.ProviderState.UNKNOWN ? 2 : 15;
                    if (age.toMinutes() >= limit && "PENDING".equals(row[0])) {
                        jdbc.update("update payments set status = 'TIMED_OUT', updated_at = now() where id = ? and status = 'PENDING'", paymentId);
                        audit.record(null, "PAYMENT_TIMED_OUT", "payment", paymentId.toString(), null);
                    }
                }
            }
        });
    }

    /** Called every minute: checks payments that have been waiting, then pays any refunds that are due. */
    public void reconcilePending() {
        List<UUID> ids = jdbc.queryForList("select id from payments where status in ('PENDING','TIMED_OUT') and created_at < now() - interval '1 minute' order by created_at limit 50", UUID.class);
        for (UUID id : ids) {
            try { reconcile(id); } catch (RuntimeException e) { log.error("Could not reconcile payment {}", id, e); }
        }
        refunds.processPending();
    }

    // ---- the core rule ---------------------------------------------------------------------------

    private Applied applyOutcome(UUID paymentId, boolean success, String eventId, String type, String payload, BigDecimal reportedAmount) {
        var p = jdbc.query("select booking_id, status, amount from payments where id = ? for update",
                (rs, i) -> new Object[] {rs.getObject("booking_id", UUID.class), rs.getString("status"), rs.getBigDecimal("amount")}, paymentId)
                .stream().findFirst().orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "UNKNOWN_PAYMENT", "That payment is not known."));
        BigDecimal amount = (BigDecimal) p[2];
        if (amount.compareTo(reportedAmount) != 0) {
            audit.record(null, "PAYMENT_AMOUNT_MISMATCH", "payment", paymentId.toString(), null);
            throw new ApiException(HttpStatus.BAD_REQUEST, "AMOUNT_MISMATCH", "The amount in the callback does not match the payment.");
        }
        // Each gateway event is processed once, however many times it is delivered.
        int fresh = jdbc.update("insert into payment_events (payment_id, provider_event_id, event_type, payload) values (?, ?, ?, ?::jsonb) on conflict (provider_event_id) do nothing",
                paymentId, eventId, type, payload);
        if (fresh == 0) return Applied.DUPLICATE;
        if (!List.of("INITIATED", "PENDING", "TIMED_OUT").contains(p[1])) return Applied.IGNORED;

        jdbc.update("update payments set status = ?, updated_at = now() where id = ?", success ? "SUCCEEDED" : "FAILED", paymentId);
        audit.record(null, success ? "PAYMENT_SUCCEEDED" : "PAYMENT_FAILED", "payment", paymentId.toString(), null);
        if (success) onPaid((UUID) p[0], paymentId, amount);
        else notifications.forBooking((UUID) p[0], "PAYMENT_FAILED", "Payment did not go through", "Your payment for booking {ref} did not go through. You have not been charged. You can try again.");
        return Applied.APPLIED;
    }

    private void onPaid(UUID bookingId, UUID paymentId, BigDecimal amount) {
        String type = jdbc.queryForObject("select booking_type from bookings where id = ?", String.class, bookingId);
        boolean honoured = "RESERVED".equals(type) ? reservations.tryConfirmAfterPayment(bookingId) : ticketBookings.tryConfirm(bookingId);
        if (honoured) {
            tickets.issue(bookingId);
            notifications.forBooking(bookingId, "BOOKING_CONFIRMED", "Booking confirmed", "Your booking {ref} is confirmed and your ticket is ready.");
            return;
        }
        // Money arrived but the booking can no longer be honoured (seats released, booking cancelled). Give it back.
        jdbc.update("update bookings set status = 'REFUND_PENDING', updated_at = now() where id = ? and status in ('PAYMENT_PENDING','FAILED','CANCELLED')", bookingId);
        jdbc.update("update booking_passengers set seat_status = 'CANCELLED' where booking_id = ?", bookingId);
        UUID cancellation = jdbc.queryForObject("insert into cancellations (booking_id, reason) values (?, ?) returning id", UUID.class,
                bookingId, "Payment arrived after the booking could no longer be honoured");
        jdbc.update("insert into refunds (cancellation_id, payment_id, amount) values (?, ?, ?)", cancellation, paymentId, amount);
        audit.record(null, "PAYMENT_REFUND_DUE", "payment", paymentId.toString(), null);
        notifications.forBooking(bookingId, "BOOKING_NOT_COMPLETED", "Your payment will be refunded", "Your booking {ref} could not be completed, so your payment is being refunded in full.");
    }

    // ---- views ------------------------------------------------------------------------------------

    private PaymentResponse view(UUID paymentId, UUID userId) {
        return jdbc.query("""
            select p.id, p.booking_id, p.status, p.amount, p.currency, p.mode, p.provider_reference, p.created_at, b.status as booking_status
            from payments p join bookings b on b.id = p.booking_id where p.id = ? and b.user_id = ?
            """, (rs, i) -> {
                String status = rs.getString("status");
                return new PaymentResponse(rs.getObject("id", UUID.class), rs.getObject("booking_id", UUID.class), status, LABELS.getOrDefault(status, status),
                        message(status), rs.getBigDecimal("amount"), rs.getString("currency").trim(), rs.getString("mode"), MODE_LABEL,
                        rs.getString("provider_reference"), rs.getString("booking_status"), rs.getObject("created_at", OffsetDateTime.class).toInstant());
            }, paymentId, userId).stream().findFirst()
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PAYMENT_NOT_FOUND", "We could not find that payment."));
    }

    static String message(String status) {
        return switch (status) {
            case "INITIATED", "PENDING" -> "Your payment is being verified. Please do not make another payment.";
            case "TIMED_OUT" -> "We have not heard back about this payment yet. Please check its status before paying again.";
            case "SUCCEEDED" -> "Your payment was received.";
            case "FAILED" -> "Your payment did not go through. You have not been charged. You can try again.";
            case "REFUNDED" -> "This payment has been refunded.";
            default -> "";
        };
    }

    private static String text(JsonNode n, String field) { return n.hasNonNull(field) ? n.get(field).asText() : null; }
}
