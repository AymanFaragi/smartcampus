package ma.ensak.smartcampus.incident.incident;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record IncidentRequest(@NotNull(message = "Choisissez une salle") Long roomId,
                              @NotNull(message = "Choisissez une catégorie") IncidentCategory category,
                              @NotBlank(message = "Décrivez le problème")
                              @Size(min = IncidentRequest.MIN_DESCRIPTION, max = IncidentRequest.MAX_DESCRIPTION,
                                    message = "La description doit faire entre 10 et 1000 caractères")
                              String description) {

    public static final int MIN_DESCRIPTION = 10;
    public static final int MAX_DESCRIPTION = 1000;

    public IncidentRequest {
        description = description == null ? null : description.strip();
    }
}
