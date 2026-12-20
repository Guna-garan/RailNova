package com.railnova.admin;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class AdminModels {
    private AdminModels() {}

    public record EnabledRequest(boolean enabled) {}
    public record RolesRequest(@NotEmpty(message = "Choose at least one role.") List<@Pattern(regexp = "PASSENGER|ADMIN|SUPPORT", message = "Unknown role.") String> roles) {}
    public record ActiveRequest(boolean active) {}
    public record CancelRunRequest(@NotBlank(message = "Choose a date.") @Pattern(regexp = "\\d{4}-\\d{2}-\\d{2}", message = "Enter the date as year-month-day.") String date) {}
    public record FareRequest(@NotNull(message = "Enter a value.") @DecimalMin(value = "0", message = "The value cannot be negative.") @DecimalMax(value = "100000", message = "That value is too large.") BigDecimal value) {}
    public record StationRequest(
            @NotBlank(message = "Enter a station code.") @Pattern(regexp = "[A-Za-z]{1,10}", message = "Use letters only, up to 10.") String code,
            @NotBlank(message = "Enter a station name.") @Size(max = 120) String name,
            @Size(max = 60) String state,
            @DecimalMin("-90") @DecimalMax("90") BigDecimal latitude,
            @DecimalMin("-180") @DecimalMax("180") BigDecimal longitude) {}

    public record UserRow(UUID id, String email, String fullName, boolean enabled, boolean emailVerified, String roles, Instant createdAt) {}
    public record BookingRow(UUID id, String reference, String type, String status, String userEmail, BigDecimal total, String journeyDate, Instant createdAt) {}
    public record PaymentRow(UUID id, UUID bookingId, String bookingReference, String status, BigDecimal amount, String provider, String mode, Instant createdAt) {}
    public record AuditRow(long id, Instant at, String actor, String action, String entityType, String entityId, String ip) {}
    public record TrainRow(UUID id, String number, String name, String type, boolean active) {}
    public record StationRow(String code, String name, String state, BigDecimal latitude, BigDecimal longitude) {}
    public record FareRow(String key, BigDecimal value, String description) {}
}
