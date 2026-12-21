package ma.ensak.smartcampus.auth.dto;

import java.time.LocalDateTime;

import ma.ensak.smartcampus.auth.entity.Role;
import ma.ensak.smartcampus.auth.entity.User;

public record UserView(Long id, String email, Role role, LocalDateTime lastLoginAt) {

    public static UserView of(User user) {
        return new UserView(user.getId(), user.getEmail(), user.getRole(), user.getLastLoginAt());
    }
}
