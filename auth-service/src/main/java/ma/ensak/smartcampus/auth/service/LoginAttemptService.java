package ma.ensak.smartcampus.auth.service;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import ma.ensak.smartcampus.auth.entity.SecurityEvent;
import ma.ensak.smartcampus.auth.entity.User;
import ma.ensak.smartcampus.auth.repository.SecurityEventRepository;
import ma.ensak.smartcampus.auth.repository.UserRepository;

@Service
public class LoginAttemptService {

    public static final int MAX_ATTEMPTS = 3;
    public static final Duration LOCK_DURATION = Duration.ofMinutes(15);
    private static final Logger log = LoggerFactory.getLogger(LoginAttemptService.class);

    private final UserRepository users;
    private final SecurityEventRepository securityEvents;
    private final Clock clock;

    public LoginAttemptService(UserRepository users, SecurityEventRepository securityEvents, Clock clock) {
        this.users = users;
        this.securityEvents = securityEvents;
        this.clock = clock;
    }

    public boolean registerFailure(User user, String ipAddress) {
        int failedAttempts = user.registerFailedAttempt();
        if (failedAttempts < MAX_ATTEMPTS) {
            users.save(user);
            return false;
        }
        LocalDateTime now = LocalDateTime.now(clock);
        user.lockUntil(now.plus(LOCK_DURATION));
        users.save(user);
        securityEvents.save(new SecurityEvent(now, user.getEmail(), ipAddress));
        log.warn("[SECURITY] {} échecs consécutifs pour {} depuis {}", failedAttempts, user.getEmail(), ipAddress);
        return true;
    }

    public void registerSuccess(User user) {
        user.registerSuccessfulLogin(LocalDateTime.now(clock));
        users.save(user);
    }
}
