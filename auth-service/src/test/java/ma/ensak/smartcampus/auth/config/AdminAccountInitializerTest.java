package ma.ensak.smartcampus.auth.config;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import ma.ensak.smartcampus.auth.repository.UserRepository;

@ExtendWith(MockitoExtension.class)
class AdminAccountInitializerTest {

    @Mock
    private UserRepository users;

    private AdminAccountInitializer initializer(String email, String password) {
        return new AdminAccountInitializer(users, new BCryptPasswordEncoder(), email, password);
    }

    @Test
    void tableNonVide_rienNestCree() {
        when(users.count()).thenReturn(3L);
        initializer("admin@usms.ac.ma", "Admin2026").afterPropertiesSet();
        verify(users, never()).save(any());
    }

    @Test
    void variablesAbsentes_rienNestCree() {
        when(users.count()).thenReturn(0L);
        initializer("", "").afterPropertiesSet();
        verify(users, never()).save(any());
    }

    @Test
    void motDePasseFaible_demarrageRefuse() {
        when(users.count()).thenReturn(0L);
        assertThatThrownBy(() -> initializer("admin@usms.ac.ma", "admin").afterPropertiesSet())
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("ADMIN_PASSWORD");
    }

    @Test
    void domaineNonInstitutionnel_demarrageRefuse() {
        when(users.count()).thenReturn(0L);
        assertThatThrownBy(() -> initializer("admin@gmail.com", "Admin2026").afterPropertiesSet())
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("ADMIN_EMAIL");
    }
}
