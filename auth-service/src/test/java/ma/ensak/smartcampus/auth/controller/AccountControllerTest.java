package ma.ensak.smartcampus.auth.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import ma.ensak.smartcampus.auth.entity.Role;
import ma.ensak.smartcampus.auth.entity.User;
import ma.ensak.smartcampus.auth.repository.UserRepository;
import ma.ensak.smartcampus.auth.service.TokenService;

@SpringBootTest
@AutoConfigureMockMvc
class AccountControllerTest {

    private static final String USERS = "/api/auth/users";
    private static final String EVENTS = "/api/auth/security-events";
    private static final String PASSWORD = "Secret123";

    @Autowired
    private MockMvc mvc;

    @Autowired
    private UserRepository users;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private TokenService tokens;

    private static String newEmail() {
        return "compte-" + UUID.randomUUID() + "@usms.ac.ma";
    }

    private User account(Role role) {
        return users.save(new User(newEmail(), passwordEncoder.encode(PASSWORD), role, true));
    }

    private User reload(User user) {
        return users.findById(user.getId()).orElseThrow();
    }

    private ResultActions as(User user, MockHttpServletRequestBuilder request) throws Exception {
        return mvc.perform(request.header("Authorization", "Bearer " + tokens.issue(user).value()));
    }

    private ResultActions create(User admin, String email, String password, String role) throws Exception {
        return as(admin, post(USERS).contentType(MediaType.APPLICATION_JSON).content(
                "{\"email\":\"" + email + "\",\"password\":\"" + password + "\",\"role\":\"" + role + "\"}"));
    }

    private ResultActions setActive(User admin, Long id, boolean active) throws Exception {
        return as(admin, patch(USERS + "/" + id + "/status").contentType(MediaType.APPLICATION_JSON)
                .content("{\"active\":" + active + "}"));
    }

    private ResultActions login(String email, String password) throws Exception {
        return mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"));
    }

    @ParameterizedTest
    @EnumSource(Role.class)
    void creation_201_etLeCompteSeConnecte(Role role) throws Exception {
        String email = newEmail();
        create(account(Role.ADMIN), email.toUpperCase(), PASSWORD, role.name())
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", containsString(USERS + "/")))
                .andExpect(jsonPath("$.email").value(email))
                .andExpect(jsonPath("$.role").value(role.name()))
                .andExpect(jsonPath("$.active").value(true))
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        assertThat(users.findByEmailIgnoreCase(email).orElseThrow().getPasswordHash()).startsWith("$2");
        login(email, PASSWORD).andExpect(status().isOk()).andExpect(jsonPath("$.user.role").value(role.name()));
    }

    @Test
    void creation_emailDejaPris_409() throws Exception {
        create(account(Role.ADMIN), "ETUDIANT@usms.ac.ma", PASSWORD, "ETUDIANT")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("Ce compte existe déjà"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"court1", "sanschiffre", "12345678"})
    void creation_motDePasseFaible_400_sansLeRepeter(String password) throws Exception {
        create(account(Role.ADMIN), newEmail(), password, "ETUDIANT")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("8 à 72 caractères")))
                .andExpect(result -> assertThat(result.getResponse().getContentAsString()).doesNotContain(password));
    }

    @Test
    void creation_motDePasseTropLong_400() throws Exception {
        create(account(Role.ADMIN), newEmail(), "a1".repeat(37), "ETUDIANT").andExpect(status().isBadRequest());
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "pas-un-email", "etudiant@gmail.com", "x@faux-usms.ac.ma", "x@usms.ac.ma.evil.com"})
    void creation_emailInvalide_400(String email) throws Exception {
        create(account(Role.ADMIN), email, PASSWORD, "ETUDIANT")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.email").isNotEmpty());
    }

    @Test
    void creation_roleInconnu_400() throws Exception {
        create(account(Role.ADMIN), newEmail(), PASSWORD, "ROOT").andExpect(status().isBadRequest());
    }

    @Test
    void liste_sansMotDePasse_etVerrouEnUtc() throws Exception {
        User locked = account(Role.ETUDIANT);
        for (int i = 0; i < 3; i++) {
            login(locked.getEmail(), "faux");
        }
        String row = "$[?(@.id==" + locked.getId() + ")]";
        as(account(Role.ADMIN), get(USERS))
                .andExpect(status().isOk())
                .andExpect(jsonPath(row + ".failedAttempts").value(3))
                .andExpect(jsonPath(row + ".lockedUntil").value(hasItem(endsWith("Z"))))
                .andExpect(content().string(not(containsString("$2a$"))));
    }

    @Test
    void desactivation_bloqueLaConnexion_puisReactivation() throws Exception {
        User admin = account(Role.ADMIN);
        User student = account(Role.ETUDIANT);

        setActive(admin, student.getId(), false).andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));
        login(student.getEmail(), PASSWORD).andExpect(status().isUnauthorized());

        setActive(admin, student.getId(), true).andExpect(status().isOk());
        login(student.getEmail(), PASSWORD).andExpect(status().isOk());
    }

    @Test
    void desactivation_deSonPropreCompte_409() throws Exception {
        User admin = account(Role.ADMIN);
        setActive(admin, admin.getId(), false).andExpect(status().isConflict());
        assertThat(reload(admin).isActive()).isTrue();
    }

    @Test
    void administrateurDesactive_sonJetonNeDonnePlusAcces() throws Exception {
        User former = account(Role.ADMIN);
        setActive(account(Role.ADMIN), former.getId(), false).andExpect(status().isOk());

        setActive(former, former.getId(), true).andExpect(status().isForbidden());
        create(former, newEmail(), PASSWORD, "ADMIN").andExpect(status().isForbidden());
        as(former, get(EVENTS)).andExpect(status().isForbidden());
        assertThat(reload(former).isActive()).isFalse();
    }

    @Test
    void deverrouillage_apresTroisEchecs() throws Exception {
        User student = account(Role.ETUDIANT);
        for (int i = 0; i < 3; i++) {
            login(student.getEmail(), "faux");
        }
        login(student.getEmail(), PASSWORD).andExpect(status().isLocked());

        as(account(Role.ADMIN), post(USERS + "/" + student.getId() + "/unlock")).andExpect(status().isNoContent());
        login(student.getEmail(), PASSWORD).andExpect(status().isOk());
    }

    @Test
    void compteIntrouvable_404() throws Exception {
        User admin = account(Role.ADMIN);
        setActive(admin, 999_999L, false).andExpect(status().isNotFound());
        as(admin, post(USERS + "/999999/unlock")).andExpect(status().isNotFound());
    }

    @Test
    void journal_plusRecentDAbord_avecFiltres() throws Exception {
        User admin = account(Role.ADMIN);
        User student = account(Role.ETUDIANT);
        for (int i = 0; i < 3; i++) {
            login(student.getEmail(), "faux");
        }

        as(admin, get(EVENTS).param("email", student.getEmail().toUpperCase()).param("size", "3"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(4))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.items.length()").value(3))
                .andExpect(jsonPath("$.items[0].type").value("VERROUILLAGE"))
                .andExpect(jsonPath("$.items[0].occurredAt").value(endsWith("Z")))
                .andExpect(jsonPath("$.items[0].ipAddress").value("127.0.0.1"))
                .andExpect(jsonPath("$.items[1].type").value("ECHEC_CONNEXION"));
        as(admin, get(EVENTS).param("email", student.getEmail()).param("type", "VERROUILLAGE"))
                .andExpect(jsonPath("$.total").value(1));
        as(admin, get(EVENTS).param("email", "%")).andExpect(jsonPath("$.total").value(0));
        as(admin, get(EVENTS).param("type", "AUTRE")).andExpect(status().isBadRequest());
    }

    @ParameterizedTest
    @EnumSource(value = Role.class, names = {"ETUDIANT", "ENSEIGNANT"})
    void etudiantEtEnseignant_403(Role role) throws Exception {
        User user = account(role);
        as(user, get(USERS)).andExpect(status().isForbidden());
        as(user, get(EVENTS)).andExpect(status().isForbidden());
        create(user, newEmail(), PASSWORD, "ADMIN").andExpect(status().isForbidden());
        setActive(user, user.getId(), true).andExpect(status().isForbidden());
        as(user, post(USERS + "/" + user.getId() + "/unlock")).andExpect(status().isForbidden());
    }

    @Test
    void sansJeton_401() throws Exception {
        mvc.perform(get(USERS)).andExpect(status().isUnauthorized());
        mvc.perform(get(EVENTS)).andExpect(status().isUnauthorized());
    }
}
