package ma.ensak.smartcampus.auth.service;

public final class PasswordPolicy {

    public static final String DOMAIN = "@usms.ac.ma";
    public static final String RULE = "8 caractères minimum, avec au moins une lettre et un chiffre";

    private PasswordPolicy() {
    }

    public static boolean isStrong(String password) {
        return password != null
                && password.length() >= 8
                && password.chars().anyMatch(Character::isLetter)
                && password.chars().anyMatch(Character::isDigit);
    }
}
