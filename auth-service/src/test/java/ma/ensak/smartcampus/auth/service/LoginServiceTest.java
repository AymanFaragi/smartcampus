package ma.ensak.smartcampus.auth.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;

import ma.ensak.smartcampus.auth.entity.Role;
import ma.ensak.smartcampus.auth.entity.SecurityEvent;
import ma.ensak.smartcampus.auth.entity.SecurityEventType;
import ma.ensak.smartcampus.auth.entity.User;
import ma.ensak.smartcampus.auth.repository.SecurityEventRepository;
import ma.ensak.smartcampus.auth.repository.UserRepository;

@SpringBootTest
class LoginServiceTest {

    private static final String IP = "10.0.0.42";

    @Autowired
    private LoginService loginService;

    @Autowired
    private UserRepository users;

    @Autowired
    private SecurityEventRepository securityEvents;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private String newAccount(boolean active) {
        String email = "etudiant-" + UUID.randomUUID() + "@usms.ac.ma";
        users.save(new User(email, passwordEncoder.encode("Secret123"), Role.ETUDIANT, active));
        return email;
    }

    private int failedAttempts(String email) {
        return users.findByEmailIgnoreCase(email).orElseThrow().getFailedAttempts();
    }

    @Test
    void identifiantsCorrects_connexionReussie() {
        String email = newAccount(true);
        assertThat(loginService.authenticate(email, "Secret123")).isEqualTo(LoginResult.SUCCESS);
    }

    @Test
    void motDePasseIncorrect_refuse() {
        String email = newAccount(true);
        assertThat(loginService.authenticate(email, "faux")).isEqualTo(LoginResult.INVALID_CREDENTIALS);
        assertThat(failedAttempts(email)).isEqualTo(1);
    }

    @Test
    void emailAvecMajuscules_connexionReussie() {
        String email = newAccount(true);
        String saisi = Character.toUpperCase(email.charAt(0)) + email.substring(1, email.indexOf('@')) + "@USMS.ac.ma";
        assertThat(loginService.authenticate(saisi, "Secret123")).isEqualTo(LoginResult.SUCCESS);
    }

    @Test
    void domaineNonInstitutionnel_refuse() {
        assertThat(loginService.authenticate("etudiant@gmail.com", "Secret123"))
                .isEqualTo(LoginResult.INVALID_EMAIL_FORMAT);
    }

    @Test
    void compteInactif_refuse() {
        String email = newAccount(false);
        assertThat(loginService.authenticate(email, "Secret123")).isEqualTo(LoginResult.INACTIVE_ACCOUNT);
    }

    @Test
    void motDePasseStockeSousFormeDeHash() {
        String email = newAccount(true);
        String hash = users.findByEmailIgnoreCase(email).orElseThrow().getPasswordHash();
        assertThat(hash).isNotEqualTo("Secret123").startsWith("$2");
    }

    @Test
    void troisEchecs_echecsPuisVerrouillageJournalises() {
        String email = newAccount(true);
        loginService.authenticate(email, "x", IP);
        loginService.authenticate(email, "x", IP);
        assertThat(loginService.authenticate(email, "x", IP)).isEqualTo(LoginResult.ACCOUNT_LOCKED);

        assertThat(securityEvents.findByEmailIgnoreCase(email))
                .hasSize(4)
                .allSatisfy(event -> {
                    assertThat(event.getIpAddress()).isEqualTo(IP);
                    assertThat(event.getOccurredAt()).isNotNull();
                })
                .extracting(SecurityEvent::getType)
                .containsOnlyOnce(SecurityEventType.VERROUILLAGE);
    }

    @Test
    void echecsSansCompteUtilisable_journalises() {
        String unknown = "Inconnu-" + UUID.randomUUID() + "@usms.ac.ma";
        String inactive = newAccount(false);
        loginService.authenticate(unknown, "x", IP);
        loginService.authenticate(inactive, "Secret123", IP);

        for (String email : List.of(unknown, inactive)) {
            assertThat(securityEvents.findByEmailIgnoreCase(email)).singleElement()
                    .satisfies(event -> {
                        assertThat(event.getType()).isEqualTo(SecurityEventType.ECHEC_CONNEXION);
                        assertThat(event.getEmail()).isEqualTo(email.toLowerCase(Locale.ROOT));
                    });
        }
    }

    @Test
    void motDePasseCorrectPendantLeVerrouillage_refuse() {
        String email = newAccount(true);
        for (int i = 0; i < LoginAttemptService.MAX_ATTEMPTS; i++) {
            loginService.authenticate(email, "x", IP);
        }

        assertThat(loginService.authenticate(email, "Secret123", IP)).isEqualTo(LoginResult.ACCOUNT_LOCKED);
        assertThat(failedAttempts(email)).isZero();
    }

    @Test
    void verrouExpire_connexionReussie() {
        String email = newAccount(true);
        User user = users.findByEmailIgnoreCase(email).orElseThrow();
        user.lockUntil(LocalDateTime.now(ZoneOffset.UTC).minusMinutes(1));
        users.save(user);

        assertThat(loginService.authenticate(email, "Secret123", IP)).isEqualTo(LoginResult.SUCCESS);
        assertThat(users.findByEmailIgnoreCase(email).orElseThrow().getLockedUntil()).isNull();
    }

    @Test
    void compteurRemisAZeroApresConnexionReussie() {
        String email = newAccount(true);
        loginService.authenticate(email, "x");
        loginService.authenticate(email, "x");
        assertThat(failedAttempts(email)).isEqualTo(2);

        assertThat(loginService.authenticate(email, "Secret123")).isEqualTo(LoginResult.SUCCESS);
        assertThat(failedAttempts(email)).isZero();
        assertThat(users.findByEmailIgnoreCase(email).orElseThrow().getLastLoginAt()).isNotNull();
    }

    @Test
    void compteDeTestDisponibleEnBase() {
        User user = users.findByEmailIgnoreCase("etudiant@usms.ac.ma").orElseThrow();
        assertThat(user.getRole()).isEqualTo(Role.ETUDIANT);
        assertThat(user.isActive()).isTrue();
        assertThat(user.getPasswordHash()).startsWith("$2");
    }

    @Test
    void messageErreurConformeAuTicket() {
        assertThat(LoginService.ERROR_MESSAGE).isEqualTo("E-mail ou mot de passe incorrect");
    }
}
