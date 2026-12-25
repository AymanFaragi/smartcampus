package ma.ensak.smartcampus.auth.dto;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

import ma.ensak.smartcampus.auth.entity.Role;
import ma.ensak.smartcampus.auth.entity.User;
import ma.ensak.smartcampus.auth.service.LoginAttemptService;

public record AccountView(Long id, String email, Role role, boolean active, int failedAttempts, Instant lockedUntil,
                          Instant lastLoginAt) {

    public static AccountView of(User user, LocalDateTime now) {
        boolean locked = user.isLockedAt(now);
        // Le compteur repart de zéro au verrouillage : un compte verrouillé a donc atteint le maximum.
        return new AccountView(user.getId(), user.getEmail(), user.getRole(), user.isActive(),
                locked ? LoginAttemptService.MAX_ATTEMPTS : user.getFailedAttempts(),
                locked ? user.getLockedUntil().toInstant(ZoneOffset.UTC) : null,
                user.getLastLoginAt() == null ? null : user.getLastLoginAt().toInstant(ZoneOffset.UTC));
    }
}
