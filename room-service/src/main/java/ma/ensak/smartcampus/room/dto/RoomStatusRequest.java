package ma.ensak.smartcampus.room.dto;

import jakarta.validation.constraints.NotNull;

public record RoomStatusRequest(@NotNull(message = "Le statut est obligatoire") Boolean active) {
}
