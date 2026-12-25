package ma.ensak.smartcampus.auth.service;

import java.nio.charset.StandardCharsets;

public final class PasswordPolicy {

    public static final String DOMAIN = "@usms.ac.ma";
    public static final String RULE = "8 à 72 caractères, avec au moins une lettre et un chiffre";

    /** Limite de BCrypt. */
    private static final int MAX_BYTES = 72;

    private PasswordPolicy() {
    }

    public static boolean isStrong(String password) {
        return password != null
                && password.length() >= 8
                && password.getBytes(StandardCharsets.UTF_8).length <= MAX_BYTES
                && password.chars().anyMatch(Character::isLetter)
                && password.chars().anyMatch(Character::isDigit);
    }
}
