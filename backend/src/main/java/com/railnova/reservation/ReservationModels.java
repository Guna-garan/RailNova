package com.railnova.reservation;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class ReservationModels {
    private ReservationModels() {}

    public record HoldRequest(
            @NotNull(message = "Choose a train.") UUID scheduleId,
            @NotBlank(message = "Choose a class.") @Pattern(regexp = "[A-Za-z0-9]{1,5}", message = "Choose a class from the list.") String travelClass,
            @Min(value = 1, message = "Choose at least 1 passenger.") @Max(value = 6, message = "You can book up to 6 passengers at a time.") int seatCount,
            @NotBlank(message = "Choose a departure station.") @Pattern(regexp = "[A-Za-z]{1,10}", message = "Choose a station from the list.") String from,
            @NotBlank(message = "Choose a destination station.") @Pattern(regexp = "[A-Za-z]{1,10}", message = "Choose a station from the list.") String to,
            @Pattern(regexp = "GENERAL|TATKAL", message = "Choose a quota from the list.") String quota,
            String reverifyToken) {}

    public record PassengerInput(
            @NotBlank(message = "Enter the passenger's full name.") @Size(max = 120, message = "Name must be 120 characters or fewer.") String fullName,
            @Min(value = 0, message = "Enter a valid age.") @Max(value = 120, message = "Enter a valid age.") int age,
            @NotBlank(message = "Choose a gender.") @Pattern(regexp = "M|F|O", message = "Choose a gender from the list.") String gender,
            @Pattern(regexp = "NONE|LOWER|MIDDLE|UPPER|SIDE_LOWER|SIDE_UPPER", message = "Choose a berth preference from the list.") String berthPreference) {}

    public record BookingRequest(
            @NotNull(message = "Your held seats were not found.") UUID holdId,
            @NotEmpty(message = "Add at least one passenger.") @Size(max = 6, message = "You can book up to 6 passengers at a time.") List<@Valid PassengerInput> passengers) {}

    public record Fare(BigDecimal baseFare, BigDecimal reservationFee, BigDecimal tatkalCharge, BigDecimal total, int passengers, BigDecimal perPassenger) {}

    public record StopRef(String code, String name, String time, String date) {}

    public record HoldResponse(UUID id, String status, Instant expiresAt, int seatCount, UUID scheduleId,
                               String trainNumber, String trainName, String travelClass, String className,
                               StopRef departure, StopRef arrival, Fare fare, String dataSource) {}

    public record PassengerView(String fullName, int age, String gender, String berthPreference, String seatStatus, Integer seatNumber) {}

    /** One shape for all three ticket types. Fields that do not apply (for example the train of a platform ticket) are absent. */
    public record BookingResponse(UUID id, String reference, String bookingType, String title, String status, String statusLabel,
                                  String mode, String modeLabel, Instant paymentDeadline, String trainNumber, String trainName,
                                  String classCode, String className, StopRef departure, StopRef arrival, int quantity,
                                  String category, String journeyKind, Fare fare, List<PassengerView> passengers,
                                  BigDecimal refundIfCancelled, Instant createdAt) {}

    public record BookingSummary(UUID id, String reference, String bookingType, String title, String status, String statusLabel,
                                 String trainNumber, String trainName, String fromName, String toName, String journeyDate,
                                 String departureTime, int passengers, BigDecimal total, Instant paymentDeadline) {}

    public record PageOf<T>(List<T> items, int page, int size, long total) {}
}
