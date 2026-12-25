package ma.ensak.smartcampus.auth.dto;

import java.util.Locale;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import ma.ensak.smartcampus.auth.entity.Role;

public record AccountRequest(
        @NotBlank(message = "L'e-mail est obligatoire")
        @Email(message = "Adresse e-mail invalide")
        @Pattern(regexp = "(?i).*@usms\\.ac\\.ma", message = "L'adresse doit se terminer par @usms.ac.ma")
        String email,

        @NotBlank(message = "Le mot de passe est obligatoire")
        String password,

        @NotNull(message = "Le rôle est obligatoire")
        Role role) {

    public String normalizedEmail() {
        return email.toLowerCase(Locale.ROOT);
    }
}
