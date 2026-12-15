package ma.ensak.smartcampus.incident.incident;

import java.time.LocalDateTime;

public record IncidentView(Long id, Long roomId, String roomCode, IncidentCategory category, String description,
                           IncidentPriority priority, IncidentStatus status, String adminComment,
                           LocalDateTime createdAt, LocalDateTime resolvedAt, String reporterEmail) {

    /** L'auteur n'est montré qu'à l'administration. */
    public static IncidentView of(Incident incident, boolean withReporter) {
        return new IncidentView(incident.getId(), incident.getRoomId(), incident.getRoomCode(),
                incident.getCategory(), incident.getDescription(), incident.getPriority(), incident.getStatus(),
                incident.getAdminComment(), incident.getCreatedAt(), incident.getResolvedAt(),
                withReporter ? incident.getReporterEmail() : null);
    }
}
