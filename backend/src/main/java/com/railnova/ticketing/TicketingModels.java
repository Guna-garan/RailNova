package com.railnova.ticketing;

import com.railnova.reservation.ReservationModels.BookingResponse;
import com.railnova.reservation.ReservationModels.Fare;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.List;

public final class TicketingModels {
    private TicketingModels() {}

    public record UnreservedRequest(
            @NotBlank(message = "Choose a departure station.") @Pattern(regexp = "[A-Za-z]{1,10}", message = "Choose a station from the list.") String from,
            @NotBlank(message = "Choose a destination station.") @Pattern(regexp = "[A-Za-z]{1,10}", message = "Choose a station from the list.") String to,
            @NotBlank(message = "Choose single or return.") @Pattern(regexp = "SINGLE|RETURN", message = "Choose single or return.") String journeyKind,
            @NotBlank(message = "Choose a ticket category.") @Pattern(regexp = "ORDINARY|EXPRESS", message = "Choose ordinary or express.") String category,
            @Min(value = 1, message = "Choose at least 1 passenger.") @Max(value = 6, message = "You can buy up to 6 tickets at a time.") int passengers) {}

    public record PlatformRequest(
            @NotBlank(message = "Choose a station.") @Pattern(regexp = "[A-Za-z]{1,10}", message = "Choose a station from the list.") String station,
            @Min(value = 1, message = "Choose at least 1 ticket.") @Max(value = 4, message = "You can buy up to 4 platform tickets at a time.") int tickets) {}

    public record Quote(String title, Fare fare, String validity, List<String> rules, String dataSource) {}

    public record TicketResponse(String ticketNumber, String qrPayload, String qrDescription, Instant validFrom, Instant validUntil,
                                 String validity, String validityLabel, Instant issuedAt, BookingResponse booking) {}
}
