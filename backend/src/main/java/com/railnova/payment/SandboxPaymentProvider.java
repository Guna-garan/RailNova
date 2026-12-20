package com.railnova.payment;

import com.railnova.common.Refs;
import java.math.BigDecimal;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * A stand-in for a real gateway that keeps its own record of every transaction, separate from RailNova's payments table.
 * No real money moves. Everything it handles is labelled "Sandbox".
 */
@Component
public class SandboxPaymentProvider implements PaymentProvider {
    private final JdbcTemplate jdbc;

    public SandboxPaymentProvider(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Override public String name() { return "SANDBOX"; }

    @Override
    public String initiate(BigDecimal amount, String currency, String idempotencyKey) {
        String ref = "sbx_" + Refs.random(14).toLowerCase();
        jdbc.update("insert into sandbox_transactions (provider_reference, amount) values (?, ?)", ref, amount);
        return ref;
    }

    @Override
    public ProviderState status(String ref) {
        return jdbc.queryForList("select outcome from sandbox_transactions where provider_reference = ?", String.class, ref).stream().findFirst()
                .map(o -> o == null ? ProviderState.PENDING : "SUCCESS".equals(o) ? ProviderState.SUCCEEDED : ProviderState.FAILED)
                .orElse(ProviderState.UNKNOWN);
    }

    @Override
    public String refund(String ref, BigDecimal amount, String refundKey) {
        return "sbx_rf_" + Refs.random(10).toLowerCase();
    }

    /** The gateway's side of "the customer finished paying". Not part of the provider contract. */
    public void recordOutcome(String ref, boolean success) {
        jdbc.update("update sandbox_transactions set outcome = ?, updated_at = now() where provider_reference = ? and outcome is null",
                success ? "SUCCESS" : "FAILURE", ref);
    }
}
