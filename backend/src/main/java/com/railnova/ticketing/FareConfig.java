package com.railnova.ticketing;

import java.math.BigDecimal;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Reads the prototype fare and validity rules from the database. */
@Component
public class FareConfig {
    private final JdbcTemplate jdbc;

    public FareConfig(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public BigDecimal get(String key) {
        BigDecimal v = jdbc.queryForObject("select config_value from fare_config where config_key = ?", BigDecimal.class, key);
        if (v == null) throw new IllegalStateException("Missing fare setting " + key);
        return v;
    }

    public int getInt(String key) { return get(key).intValue(); }
}
