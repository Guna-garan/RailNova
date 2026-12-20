package com.railnova.reservation;

import static org.junit.jupiter.api.Assertions.*;

import com.railnova.exception.ApiException;
import com.railnova.reservation.ReservationModels.*;
import com.railnova.search.SearchService;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * The key correctness test: many passengers compete for the last seats of one class at the same moment.
 * Needs Docker.
 */
@SpringBootTest
@Testcontainers
class SeatConcurrencyIT {
    @Container
    static PostgreSQLContainer<?> pg = new PostgreSQLContainer<>("postgres:16");

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", pg::getJdbcUrl);
        r.add("spring.datasource.username", pg::getUsername);
        r.add("spring.datasource.password", pg::getPassword);
        r.add("railnova.jwt.secret", () -> Base64.getEncoder().encodeToString(new byte[48]));
    }

    @Autowired ReservationService reservations;
    @Autowired JdbcTemplate jdbc;

    private UUID newUser(String email) {
        return jdbc.queryForObject("insert into users (email, password_hash, full_name) values (?, 'x', 'Load Test User') returning id", UUID.class, email);
    }

    @Test
    void fortyPassengersCompeteForSeventeenSeatsAndNoSeatIsSoldTwice() throws Exception {
        LocalDate date = LocalDate.now(SearchService.IST).plusDays(5);
        UUID schedule = jdbc.queryForObject("select s.id from schedules s join trains t on t.id = s.train_id where t.number = 'RN005' and s.run_date = ?", UUID.class, date);
        UUID inventory = jdbc.queryForObject("""
            select inv.id from journey_inventory inv join travel_classes c on c.id = inv.travel_class_id
            where inv.schedule_id = ? and c.code = '1A' and inv.quota = 'GENERAL'""", UUID.class, schedule);
        Integer seats = jdbc.queryForObject("select total_seats from journey_inventory where id = ?", Integer.class, inventory);
        assertEquals(17, seats);

        int people = 40;
        List<UUID> users = new ArrayList<>();
        for (int i = 0; i < people; i++) users.add(newUser("load" + i + "@example.com"));

        ExecutorService pool = Executors.newFixedThreadPool(people);
        CountDownLatch go = new CountDownLatch(1);
        AtomicInteger won = new AtomicInteger(), soldOut = new AtomicInteger();
        List<Future<UUID>> results = new ArrayList<>();
        for (int i = 0; i < people; i++) {
            final int n = i;
            results.add(pool.submit(() -> {
                go.await();
                try {
                    HoldResponse h = reservations.createHold(users.get(n), new HoldRequest(schedule, "1A", 1, "MS", "CAPE", null, null), "load-key-" + String.format("%04d", n));
                    won.incrementAndGet();
                    return h.id();
                } catch (ApiException e) {
                    assertEquals("SOLD_OUT", e.getCode());
                    soldOut.incrementAndGet();
                    return null;
                }
            }));
        }
        go.countDown();
        List<UUID> holds = new ArrayList<>();
        for (Future<UUID> f : results) { UUID id = f.get(60, TimeUnit.SECONDS); if (id != null) holds.add(id); }
        pool.shutdown();

        assertEquals(17, won.get(), "exactly the number of seats that exist can be held");
        assertEquals(23, soldOut.get());
        Integer total = jdbc.queryForObject("select count(*) from seat_holds h, unnest(h.seat_numbers) n where h.inventory_id = ?", Integer.class, inventory);
        Integer distinct = jdbc.queryForObject("select count(distinct n) from seat_holds h, unnest(h.seat_numbers) n where h.inventory_id = ?", Integer.class, inventory);
        assertEquals(17, total);
        assertEquals(17, distinct, "no seat number appears in two holds");

        // Pay for five of them: each gets its own seat.
        List<UUID> bookings = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            UUID holdId = holds.get(i);
            UUID user = jdbc.queryForObject("select user_id from seat_holds where id = ?", UUID.class, holdId);
            BookingResponse b = reservations.createBooking(user, new BookingRequest(holdId, List.of(new PassengerInput("Load Passenger", 30, "M", "NONE"))), "load-book-" + i + "-0000");
            bookings.add(b.id());
        }
        for (int i = 0; i < 5; i++) reservations.confirmAfterPayment(bookings.get(i));
        assertEquals(5, jdbc.queryForObject("select count(*) from seat_allocations where inventory_id = ?", Integer.class, inventory));
        assertEquals(5, jdbc.queryForObject("select count(distinct seat_number) from seat_allocations where inventory_id = ?", Integer.class, inventory));

        // Even a bug in application code could not double-sell: the database refuses the second allocation.
        Integer takenSeat = jdbc.queryForObject("select min(seat_number) from seat_allocations where inventory_id = ?", Integer.class, inventory);
        UUID unallocatedPassenger = jdbc.queryForObject("select id from booking_passengers where booking_id = ?", UUID.class, bookings.get(5));
        assertThrows(DataIntegrityViolationException.class, () ->
            jdbc.update("insert into seat_allocations (inventory_id, seat_number, booking_passenger_id) values (?,?,?)", inventory, takenSeat, unallocatedPassenger));
    }
}
