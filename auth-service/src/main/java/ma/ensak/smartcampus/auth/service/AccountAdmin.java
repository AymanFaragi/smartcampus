package ma.ensak.smartcampus.auth.service;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import ma.ensak.smartcampus.auth.dto.AccountRequest;
import ma.ensak.smartcampus.auth.entity.User;
import ma.ensak.smartcampus.auth.repository.UserRepository;

@Service
public class AccountAdmin {

    /** Le jeton d'un administrateur désactivé reste valide jusqu'à son expiration : on vérifie aussi son compte. */
    public static final String ACTIVE_ADMIN = "hasRole('ADMIN') and @accountAdmin.isActive(authentication.name)";

    static final String NOT_FOUND = "Compte introuvable";
    static final String EMAIL_TAKEN = "Ce compte existe déjà";
    static final String OWN_ACCOUNT = "Vous ne pouvez pas désactiver votre propre compte";

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;

    public AccountAdmin(UserRepository users, PasswordEncoder passwordEncoder) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public boolean isActive(String userId) {
        return users.findById(Long.valueOf(userId)).filter(User::isActive).isPresent();
    }

    @Transactional
    public User create(AccountRequest request) {
        if (!PasswordPolicy.isStrong(request.password())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mot de passe : " + PasswordPolicy.RULE);
        }
        String email = request.normalizedEmail();
        if (users.findByEmailIgnoreCase(email).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, EMAIL_TAKEN);
        }
        return users.save(new User(email, passwordEncoder.encode(request.password()), request.role(), true));
    }

    @Transactional
    public User setActive(Long id, boolean active, Long adminId) {
        User user = find(id);
        if (!active && id.equals(adminId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, OWN_ACCOUNT);
        }
        user.setActive(active);
        return user;
    }

    @Transactional
    public void unlock(Long id) {
        find(id).unlock();
    }

    private User find(Long id) {
        return users.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, NOT_FOUND));
    }
}
