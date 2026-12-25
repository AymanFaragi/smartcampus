package ma.ensak.smartcampus.auth.dto;

import java.time.Instant;
import java.time.ZoneOffset;

import ma.ensak.smartcampus.auth.entity.SecurityEvent;
import ma.ensak.smartcampus.auth.entity.SecurityEventType;

public record SecurityEventView(Long id, Instant occurredAt, SecurityEventType type, String email, String ipAddress) {

    public static SecurityEventView of(SecurityEvent event) {
        return new SecurityEventView(event.getId(), event.getOccurredAt().toInstant(ZoneOffset.UTC), event.getType(),
                event.getEmail(), event.getIpAddress());
    }
}
