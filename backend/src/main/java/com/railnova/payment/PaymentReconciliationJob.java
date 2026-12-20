package com.railnova.payment;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class PaymentReconciliationJob {
    private final PaymentService payments;

    public PaymentReconciliationJob(PaymentService payments) { this.payments = payments; }

    @Scheduled(fixedDelay = 60_000, initialDelay = 60_000)
    public void run() { payments.reconcilePending(); }
}
