package com.railnova.payment;

import com.railnova.common.AuditService;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** Pays out refunds that are owed. Runs right after a cancellation and again every minute, so none is ever lost. */
@Service
public class RefundService {
    private static final Logger log = LoggerFactory.getLogger(RefundService.class);

    private record Row(BigDecimal amount, UUID paymentId, String providerReference, UUID bookingId) {}

    private final JdbcTemplate jdbc;
    private final PaymentProvider provider;
    private final AuditService audit;
    private final com.railnova.notification.NotificationService notifications;
    private final TransactionTemplate tx;

    public RefundService(JdbcTemplate jdbc, PaymentProvider provider, AuditService audit, com.railnova.notification.NotificationService notifications, PlatformTransactionManager tm) {
        this.jdbc = jdbc;
        this.provider = provider;
        this.audit = audit;
        this.notifications = notifications;
        this.tx = new TransactionTemplate(tm);
    }

    public void processPending() {
        List<UUID> ids = jdbc.queryForList("select id from refunds where status = 'PENDING' order by created_at limit 20", UUID.class);
        for (UUID id : ids) {
            try {
                tx.executeWithoutResult(s -> processOne(id));
            } catch (RuntimeException e) {
                log.error("Refund {} could not be processed", id, e);
            }
        }
    }

    private void processOne(UUID refundId) {
        Row r = jdbc.query("""
            select r.amount, p.id as payment_id, p.provider_reference, c.booking_id
            from refunds r join payments p on p.id = r.payment_id join cancellations c on c.id = r.cancellation_id
            where r.id = ? and r.status = 'PENDING' for update of r skip locked
            """, (rs, i) -> new Row(rs.getBigDecimal("amount"), rs.getObject("payment_id", UUID.class), rs.getString("provider_reference"),
                rs.getObject("booking_id", UUID.class)), refundId).stream().findFirst().orElse(null);
        if (r == null) return;

        String reference = provider.refund(r.providerReference(), r.amount(), refundId.toString());
        jdbc.update("update refunds set status = 'COMPLETED', provider_reference = ? where id = ?", reference, refundId);
        jdbc.update("update payments set status = 'REFUNDED', updated_at = now() where id = ?", r.paymentId());
        jdbc.update("update bookings set status = 'REFUNDED', updated_at = now() where id = ?", r.bookingId());
        audit.record(null, "REFUND_COMPLETED", "refund", refundId.toString(), null);
        notifications.forBooking(r.bookingId(), "REFUND_COMPLETED", "Your refund has been issued", "Your refund for booking {ref} has been issued.");
    }
}
