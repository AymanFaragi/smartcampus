package ma.ensak.smartcampus.auth.dto;

import jakarta.validation.constraints.NotNull;

public record AccountStatusRequest(@NotNull(message = "Le statut est obligatoire") Boolean active) {
}
