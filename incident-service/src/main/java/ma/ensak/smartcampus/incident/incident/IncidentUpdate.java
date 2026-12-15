package ma.ensak.smartcampus.incident.incident;

import jakarta.validation.constraints.Size;

public record IncidentUpdate(IncidentStatus status,
                             IncidentPriority priority,
                             @Size(max = 1000, message = "Le commentaire ne doit pas dépasser 1000 caractères")
                             String comment) {

    public IncidentUpdate {
        comment = comment == null || comment.isBlank() ? null : comment.strip();
    }
}
