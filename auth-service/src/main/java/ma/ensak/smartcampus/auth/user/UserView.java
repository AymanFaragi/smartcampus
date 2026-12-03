package ma.ensak.smartcampus.auth.user;

import java.time.LocalDateTime;

public record UserView(Long id, String email, Role role, LocalDateTime lastLoginAt) {

    public static UserView of(User user) {
        return new UserView(user.getId(), user.getEmail(), user.getRole(), user.getLastLoginAt());
    }
}
