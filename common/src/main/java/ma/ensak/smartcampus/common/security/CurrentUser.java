package ma.ensak.smartcampus.common.security;

import org.springframework.security.oauth2.jwt.Jwt;

public record CurrentUser(Long id, String email, String role) {

    public static final String EMAIL_CLAIM = "email";
    public static final String ROLE_CLAIM = "role";

    public static CurrentUser from(Jwt jwt) {
        return new CurrentUser(Long.valueOf(jwt.getSubject()), jwt.getClaimAsString(EMAIL_CLAIM),
                jwt.getClaimAsString(ROLE_CLAIM));
    }

    public boolean isAdmin() {
        return "ADMIN".equals(role);
    }
}
