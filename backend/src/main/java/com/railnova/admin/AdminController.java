package com.railnova.admin;

import com.railnova.admin.AdminModels.*;
import com.railnova.payment.RefundService;
import com.railnova.reservation.ReservationModels.PageOf;
import com.railnova.security.CurrentUser;
import jakarta.validation.Valid;
//import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

/** Reading is open to ADMIN and SUPPORT; every change needs ADMIN. Both rules are enforced in SecurityConfig. */
@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {
    private final AdminService admin;
    private final RefundService refunds;

    public AdminController(AdminService admin, RefundService refunds) {
        this.admin = admin;
        this.refunds = refunds;
    }

    @GetMapping("/overview") public Map<String, Object> overview() { return admin.overview(); }
    @GetMapping("/health") public Map<String, Object> health() { return admin.health(); }

    @GetMapping("/users")
    public PageOf<UserRow> users(@RequestParam(defaultValue = "") String q, @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "25") int size) {
        return admin.users(q, page, size);
    }

    @PutMapping("/users/{id}/enabled")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void enabled(@PathVariable UUID id, @RequestBody EnabledRequest body) { admin.setEnabled(CurrentUser.id(), id, body.enabled()); }

    @PutMapping("/users/{id}/roles")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void roles(@PathVariable UUID id, @Valid @RequestBody RolesRequest body) { admin.setRoles(CurrentUser.id(), id, body.roles()); }

    @GetMapping("/bookings")
    public PageOf<BookingRow> bookings(@RequestParam(required = false) String status, @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "25") int size) {
        return admin.bookings(status, page, size);
    }

    @GetMapping("/payments")
    public PageOf<PaymentRow> payments(@RequestParam(required = false) String status, @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "25") int size) {
        return admin.payments(status, page, size);
    }

    @GetMapping("/audit")
    public PageOf<AuditRow> audit(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "25") int size) { return admin.audit(page, size); }

    @GetMapping("/trains") public List<TrainRow> trains() { return admin.trains(); }

    @PutMapping("/trains/{id}/active")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void active(@PathVariable UUID id, @RequestBody ActiveRequest body) { admin.setTrainActive(CurrentUser.id(), id, body.active()); }

    @PostMapping("/trains/{id}/cancel-run")
    public Map<String, Integer> cancelRun(@PathVariable UUID id, @Valid @RequestBody CancelRunRequest body) {
        int affected = admin.cancelRun(CurrentUser.id(), id, LocalDate.parse(body.date()));
        refunds.processPending();
        return Map.of("bookingsAffected", affected);
    }

    @GetMapping("/stations") public List<StationRow> stations() { return admin.stations(); }

    @PutMapping("/stations")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void saveStation(@Valid @RequestBody StationRequest body) { admin.saveStation(CurrentUser.id(), body); }

    @GetMapping("/fares") public List<FareRow> fares() { return admin.fares(); }

    @PutMapping("/fares/{key}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void fare(@PathVariable String key, @Valid @RequestBody FareRequest body) { admin.setFare(CurrentUser.id(), key, body.value()); }
}
