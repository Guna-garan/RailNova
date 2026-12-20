package com.railnova.payment;

import com.railnova.exception.ApiException;
import com.railnova.payment.PaymentModels.*;
import com.railnova.security.CurrentUser;
import jakarta.validation.Valid;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/payments")
public class PaymentController {
    private final PaymentService payments;

    public PaymentController(PaymentService payments) { this.payments = payments; }

    private static String key(String header) {
        if (header == null || !header.matches("[A-Za-z0-9_-]{8,64}")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_IDEMPOTENCY_KEY", "Your request could not be checked. Please reload the page and try again.");
        }
        return header;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PaymentResponse create(@Valid @RequestBody PaymentRequest req, @RequestHeader(name = "Idempotency-Key", required = false) String key) {
        return payments.create(CurrentUser.id(), req.bookingId(), key(key));
    }

    @GetMapping("/{id}")
    public PaymentResponse get(@PathVariable UUID id) { return payments.get(CurrentUser.id(), id); }

    @GetMapping("/by-booking/{bookingId}")
    public PaymentResponse latest(@PathVariable UUID bookingId) { return payments.latestForBooking(CurrentUser.id(), bookingId); }

    @PostMapping("/{id}/verify")
    public PaymentResponse verify(@PathVariable UUID id) { return payments.verify(CurrentUser.id(), id); }

    @PostMapping("/{id}/sandbox-complete")
    public PaymentResponse sandboxComplete(@PathVariable UUID id, @Valid @RequestBody SandboxOutcome body) {
        return payments.sandboxComplete(CurrentUser.id(), id, body.outcome());
    }

    /** Gateway callbacks. No login is possible here, so the signature is the only way in. */
    @PostMapping("/webhook")
    public Map<String, String> webhook(@RequestBody String body, @RequestHeader(name = "X-RailNova-Signature", required = false) String signature) {
        return Map.of("result", payments.handleWebhook(body, signature));
    }
}
