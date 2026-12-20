package com.railnova.ticketing;

import com.railnova.exception.ApiException;
import com.railnova.reservation.ReservationModels.BookingResponse;
import com.railnova.security.CurrentUser;
import com.railnova.ticketing.TicketingModels.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class TicketBookingController {
    private final TicketBookingService service;

    public TicketBookingController(TicketBookingService service) { this.service = service; }

    private static String key(String header) {
        if (header == null || !header.matches("[A-Za-z0-9_-]{8,64}")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_IDEMPOTENCY_KEY", "Your request could not be checked. Please reload the page and try again.");
        }
        return header;
    }

    @PostMapping("/unreserved/quote")
    public Quote unreservedQuote(@Valid @RequestBody UnreservedRequest req) { return service.quoteUnreserved(req); }

    @PostMapping("/unreserved/bookings")
    @ResponseStatus(HttpStatus.CREATED)
    public BookingResponse unreservedBooking(@Valid @RequestBody UnreservedRequest req, @RequestHeader(name = "Idempotency-Key", required = false) String key) {
        return service.createUnreserved(CurrentUser.id(), req, key(key));
    }

    @PostMapping("/platform/quote")
    public Quote platformQuote(@Valid @RequestBody PlatformRequest req) { return service.quotePlatform(req); }

    @PostMapping("/platform/bookings")
    @ResponseStatus(HttpStatus.CREATED)
    public BookingResponse platformBooking(@Valid @RequestBody PlatformRequest req, @RequestHeader(name = "Idempotency-Key", required = false) String key) {
        return service.createPlatform(CurrentUser.id(), req, key(key));
    }
}
