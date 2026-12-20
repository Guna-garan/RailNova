package com.railnova.payment;

import java.math.BigDecimal;

/**
 * Everything RailNova needs from a payment gateway. The built-in sandbox implements it today;
 * a real gateway (for example Razorpay in test mode) can be added later without touching booking code.
 */
public interface PaymentProvider {
    enum ProviderState { SUCCEEDED, FAILED, PENDING, UNKNOWN }

    String name();

    /** Starts a payment and returns the gateway's own reference for it. */
    String initiate(BigDecimal amount, String currency, String idempotencyKey);

    /** Asks the gateway what really happened. Used when a callback is late or never arrives. */
    ProviderState status(String providerReference);

    /** Returns money to the passenger. Returns the gateway's refund reference. */
    String refund(String providerReference, BigDecimal amount, String refundKey);
}
