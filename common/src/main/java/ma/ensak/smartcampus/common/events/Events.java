package ma.ensak.smartcampus.common.events;

import java.time.Instant;

public final class Events {

    public static final String EXCHANGE = "smartcampus.events";
    public static final String DEAD_LETTER_EXCHANGE = "smartcampus.events.dlx";

    public static final String ROOM_DEACTIVATED = "room.deactivated";
    public static final String INCIDENT_OPENED = "incident.opened";
    public static final String INCIDENT_CLOSED = "incident.closed";
    public static final String ALL_INCIDENT_EVENTS = "incident.*";
    public static final String TOKEN_REVOKED = "auth.token-revoked";

    private Events() {
    }

    public record TokenRevoked(String tokenId, Instant expiresAt) {
    }

    public record RoomDeactivated(Long roomId, String roomCode) {
    }

    public record IncidentOpened(Long incidentId, Long roomId, String category) {
    }

    public record IncidentClosed(Long incidentId, Long roomId, String status) {
    }
}
