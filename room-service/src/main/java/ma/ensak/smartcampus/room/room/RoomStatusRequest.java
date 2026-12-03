package ma.ensak.smartcampus.room.room;

import jakarta.validation.constraints.NotNull;

public record RoomStatusRequest(@NotNull(message = "Le statut est obligatoire") Boolean active) {
}
