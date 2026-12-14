package ma.ensak.smartcampus.auth.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import ma.ensak.smartcampus.auth.entity.Role;
import ma.ensak.smartcampus.auth.entity.User;
import ma.ensak.smartcampus.auth.repository.UserRepository;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:sans_demo;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "smartcampus.seed-demo-data=false",
        "smartcampus.admin.email=Premier.Admin@usms.ac.ma",
        "smartcampus.admin.password=Premier2026"
})
class DemoDataDisabledTest {

    @Autowired
    private UserRepository users;

    @Test
    void sansSeedDemoData_aucunCompteDeDemo_seulLePremierAdministrateur() {
        assertThat(users.findByEmailIgnoreCase("etudiant@usms.ac.ma")).isEmpty();
        assertThat(users.findAll())
                .singleElement()
                .satisfies(admin -> {
                    assertThat(admin.getEmail()).isEqualTo("premier.admin@usms.ac.ma");
                    assertThat(admin.getRole()).isEqualTo(Role.ADMIN);
                    assertThat(admin.getPasswordHash()).startsWith("$2").isNotEqualTo("Premier2026");
                });
    }

    @Test
    void premierAdministrateurActif() {
        User admin = users.findByEmailIgnoreCase("premier.admin@usms.ac.ma").orElseThrow();
        assertThat(admin.isActive()).isTrue();
    }
}
