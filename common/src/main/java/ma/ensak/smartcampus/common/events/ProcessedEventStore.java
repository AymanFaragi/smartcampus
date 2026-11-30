package ma.ensak.smartcampus.common.events;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;

public class ProcessedEventStore {

    private final JdbcTemplate jdbc;

    public ProcessedEventStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public boolean markProcessed(UUID eventId) {
        Integer existing = jdbc.queryForObject(
                "SELECT COUNT(*) FROM processed_event WHERE event_id = ?", Integer.class, eventId);
        if (existing != null && existing > 0) {
            return false;
        }
        jdbc.update("INSERT INTO processed_event (event_id, processed_at) VALUES (?, ?)",
                eventId, Timestamp.from(Instant.now()));
        return true;
    }
}
