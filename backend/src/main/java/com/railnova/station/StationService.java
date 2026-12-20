package com.railnova.station;

import com.railnova.exception.ApiException;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class StationService {
    public record StationDto(String code, String name, String state) {}

    private final JdbcTemplate jdbc;

    public StationService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    /** Matches the station code, the start of the name, or the start of any word in the name. */
    public List<StationDto> search(String query) {
        String q = query == null ? "" : query.trim().replaceAll("[%_\\\\]", "");
        if (q.isEmpty()) return List.of();
        if (q.length() > 40) throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_QUERY", "Please enter a shorter station name.");
        return jdbc.query("""
            select code, name, state from stations
            where upper(code) like upper(?) || '%' or lower(name) like lower(?) || '%' or lower(name) like '% ' || lower(?) || '%'
            order by case when upper(code) = upper(?) then 0 when lower(name) like lower(?) || '%' then 1 else 2 end, name
            limit 10
            """, (rs, i) -> new StationDto(rs.getString("code"), rs.getString("name"), rs.getString("state")), q, q, q, q, q);
    }
}
