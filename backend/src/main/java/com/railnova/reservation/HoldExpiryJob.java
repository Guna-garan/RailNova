package com.railnova.reservation;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class HoldExpiryJob {
    private final ReservationService reservations;

    public HoldExpiryJob(ReservationService reservations) { this.reservations = reservations; }

    @Scheduled(fixedDelay = 30_000, initialDelay = 30_000)
    public void run() { reservations.expireStale(); }
}
