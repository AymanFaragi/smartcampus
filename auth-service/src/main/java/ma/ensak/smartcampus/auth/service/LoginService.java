package ma.ensak.smartcampus.auth.service;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Locale;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import ma.ensak.smartcampus.auth.entity.User;
import ma.ensak.smartcampus.auth.repository.UserRepository;

@Service
public class LoginService {

    public static final String ERROR_MESSAGE = "E-mail ou mot de passe incorrect";

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final LoginAttemptService loginAttempts;
    private final Clock clock;

    public LoginService(UserRepository users, PasswordEncoder passwordEncoder, LoginAttemptService loginAttempts,
                        Clock clock) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.loginAttempts = loginAttempts;
        this.clock = clock;
    }

    public LoginResult authenticate(String email, String password) {
        return authenticate(email, password, null);
    }

    public LoginResult authenticate(String email, String password, String ipAddress) {
        return login(email, password, ipAddress).result();
    }

    public LoginOutcome login(String email, String password, String ipAddress) {
        if (email == null || !email.toLowerCase(Locale.ROOT).endsWith(PasswordPolicy.DOMAIN)) {
            return LoginOutcome.failure(LoginResult.INVALID_EMAIL_FORMAT);
        }

        User user = users.findByEmailIgnoreCase(email).orElse(null);
        if (user == null) {
            loginAttempts.recordFailure(email.toLowerCase(Locale.ROOT), ipAddress);
            return LoginOutcome.failure(LoginResult.INVALID_CREDENTIALS);
        }
        if (!user.isActive()) {
            loginAttempts.recordFailure(user.getEmail(), ipAddress);
            return LoginOutcome.failure(LoginResult.INACTIVE_ACCOUNT);
        }
        if (user.isLockedAt(LocalDateTime.now(clock))) {
            loginAttempts.recordFailure(user.getEmail(), ipAddress);
            return LoginOutcome.failure(LoginResult.ACCOUNT_LOCKED);
        }

        if (password != null && passwordEncoder.matches(password, user.getPasswordHash())) {
            loginAttempts.registerSuccess(user);
            return new LoginOutcome(LoginResult.SUCCESS, user);
        }

        boolean logged = loginAttempts.registerFailure(user, ipAddress);
        return LoginOutcome.failure(logged ? LoginResult.ACCOUNT_LOCKED : LoginResult.INVALID_CREDENTIALS);
    }
}
