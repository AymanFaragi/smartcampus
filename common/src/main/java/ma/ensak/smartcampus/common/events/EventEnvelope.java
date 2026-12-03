package ma.ensak.smartcampus.common.events;

import java.time.Instant;
import java.util.UUID;

public record EventEnvelope<T>(UUID eventId, String type, Instant occurredAt, T data) {

    public static <T> EventEnvelope<T> of(String type, T data) {
        return new EventEnvelope<>(UUID.randomUUID(), type, Instant.now(), data);
    }
}
