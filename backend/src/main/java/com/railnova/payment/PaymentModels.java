package com.railnova.payment;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public final class PaymentModels {
    private PaymentModels() {}

    public record PaymentRequest(@NotNull(message = "Choose a booking to pay for.") UUID bookingId) {}

    public record SandboxOutcome(@NotBlank @Pattern(regexp = "SUCCESS|FAILURE|NO_CALLBACK", message = "Choose a sandbox result.") String outcome) {}

    public record PaymentResponse(UUID id, UUID bookingId, String status, String statusLabel, String message, BigDecimal amount, String currency,
                                  String mode, String modeLabel, String providerReference, String bookingStatus, Instant createdAt) {}
}
