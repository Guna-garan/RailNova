package com.railnova.reservation;

import com.railnova.exception.ApiException;
import com.railnova.reservation.ReservationModels.*;
import com.railnova.security.CurrentUser;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/reservations")
public class ReservationController {
    private final ReservationService reservations;
    private final com.railnova.payment.RefundService refunds;

    public ReservationController(ReservationService reservations, com.railnova.payment.RefundService refunds) {
        this.reservations = reservations;
        this.refunds = refunds;
    }

    /** Retried requests send the same key, so a flaky connection can never take seats or create bookings twice. */
    private static String key(String header) {
        if (header == null || !header.matches("[A-Za-z0-9_-]{8,64}")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_IDEMPOTENCY_KEY", "Your request could not be checked. Please reload the page and try again.");
        }
        return header;
    }

    @PostMapping("/holds")
    @ResponseStatus(HttpStatus.CREATED)
    public HoldResponse hold(@Valid @RequestBody HoldRequest req, @RequestHeader(name = "Idempotency-Key", required = false) String key) {
        return reservations.createHold(CurrentUser.id(), req, key(key));
    }

    @GetMapping("/holds/{id}")
    public HoldResponse getHold(@PathVariable UUID id) { return reservations.getHold(CurrentUser.id(), id); }

    @PostMapping("/holds/{id}/release")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void release(@PathVariable UUID id) { reservations.releaseHold(CurrentUser.id(), id); }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BookingResponse create(@Valid @RequestBody BookingRequest req, @RequestHeader(name = "Idempotency-Key", required = false) String key) {
        return reservations.createBooking(CurrentUser.id(), req, key(key));
    }

    @GetMapping
    public PageOf<BookingSummary> list(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return reservations.list(CurrentUser.id(), page, size);
    }

    @GetMapping("/{id}")
    public BookingResponse get(@PathVariable UUID id) { return reservations.getBooking(CurrentUser.id(), id); }

    @PostMapping("/{id}/cancel")
    public BookingResponse cancel(@PathVariable UUID id) {
        reservations.cancel(CurrentUser.id(), id);
        refunds.processPending();
        return reservations.getBooking(CurrentUser.id(), id);
    }
}
