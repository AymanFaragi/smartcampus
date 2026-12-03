package ma.ensak.smartcampus.room.room;

import java.util.EnumSet;
import java.util.Locale;
import java.util.Set;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Création ou modification d'une salle (administration). */
public record RoomRequest(
        @NotBlank(message = "Le code est obligatoire")
        @Size(max = 20, message = "Le code fait au plus 20 caractères")
        @Pattern(regexp = "\\s*[A-Za-z0-9-]*\\s*", message = "Le code ne contient que des lettres, des chiffres et des tirets")
        String code,

        @NotBlank(message = "Le nom est obligatoire")
        @Size(max = 100, message = "Le nom fait au plus 100 caractères")
        String name,

        @NotBlank(message = "Le bâtiment est obligatoire")
        @Size(max = 50, message = "Le bâtiment fait au plus 50 caractères")
        String building,

        @NotNull(message = "L'étage est obligatoire")
        @Min(value = 0, message = "Étage entre 0 et 20")
        @Max(value = 20, message = "Étage entre 0 et 20")
        Integer floor,

        @NotNull(message = "La capacité est obligatoire")
        @Min(value = 1, message = "Capacité entre 1 et 500")
        @Max(value = 500, message = "Capacité entre 1 et 500")
        Integer capacity,

        @NotNull(message = "Le type est obligatoire")
        RoomType type,

        Set<Equipment> equipment) {

    /** Code en majuscules, sans espaces autour (« a-204 » devient « A-204 »). */
    public String normalizedCode() {
        return code.trim().toUpperCase(Locale.ROOT);
    }

    public String normalizedBuilding() {
        return building.trim().toUpperCase(Locale.ROOT);
    }

    public Set<Equipment> equipmentOrNone() {
        return equipment == null || equipment.isEmpty() ? EnumSet.noneOf(Equipment.class) : EnumSet.copyOf(equipment);
    }
}
