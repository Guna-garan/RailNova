package com.railnova.common;

import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** Writes security-relevant events. Never pass passwords, tokens or card data here. */
@Service
public class AuditService {
    private final JdbcTemplate jdbc;

    public AuditService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public void record(UUID actorId, String action, String entityType, String entityId, String ip) {
        jdbc.update("insert into audit_logs (actor_id, action, entity_type, entity_id, ip_address) values (?,?,?,?,?)",
                actorId, action, entityType, entityId, ip);
    }
}
