package com.railnova.ticketing;

import com.railnova.security.CurrentUser;
import com.railnova.ticketing.TicketingModels.TicketResponse;
import java.util.UUID;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/tickets")
public class TicketController {
    private final TicketService tickets;

    public TicketController(TicketService tickets) { this.tickets = tickets; }

    /** The ticket of one of your own bookings. Anyone else gets "not found". */
    @GetMapping("/{bookingId}")
    public TicketResponse get(@PathVariable UUID bookingId) { return tickets.get(CurrentUser.id(), bookingId); }
}
