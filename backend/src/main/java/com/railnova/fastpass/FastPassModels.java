package com.railnova.fastpass;

import com.railnova.reservation.ReservationModels.Fare;
import com.railnova.reservation.ReservationModels.PassengerInput;
import com.railnova.reservation.ReservationModels.StopRef;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class FastPassModels {
    private FastPassModels() {}

    public record PlanRequest(
            @NotNull(message = "Choose a train.") UUID scheduleId,
            @NotBlank(message = "Choose a class.") @Pattern(regexp = "[A-Za-z0-9]{1,5}", message = "Choose a class from the list.") String travelClass,
            @NotBlank(message = "Choose a departure station.") @Pattern(regexp = "[A-Za-z]{1,10}", message = "Choose a station from the list.") String from,
            @NotBlank(message = "Choose a destination station.") @Pattern(regexp = "[A-Za-z]{1,10}", message = "Choose a station from the list.") String to,
            @NotEmpty(message = "Add at least one passenger.") @Size(max = 4, message = "Tatkal bookings are limited to 4 passengers.") List<@Valid PassengerInput> passengers,
            boolean paymentReady) {}

    public record ChecklistItem(String label, boolean done) {}

    public record PlanResponse(UUID id, UUID scheduleId, String trainNumber, String trainName, String classCode, String className,
                               StopRef departure, StopRef arrival, String quota, List<PassengerInput> passengers, boolean paymentReady,
                               Fare estimate, Instant opensAt, Instant serverNow, String status, int availableSeats,
                               List<ChecklistItem> checklist, String note) {}
}
