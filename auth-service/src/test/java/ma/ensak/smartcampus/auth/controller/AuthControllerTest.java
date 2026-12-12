package ma.ensak.smartcampus.auth.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.web.servlet.MockMvc;

import com.jayway.jsonpath.JsonPath;

import ma.ensak.smartcampus.auth.entity.Role;
import ma.ensak.smartcampus.auth.entity.User;
import ma.ensak.smartcampus.auth.repository.UserRepository;
import ma.ensak.smartcampus.auth.service.LoginAttemptService;
import ma.ensak.smartcampus.auth.service.LoginService;

@SpringBootTest
@AutoConfigureMockMvc
class AuthControllerTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JwtDecoder jwtDecoder;

    @Autowired
    private UserRepository users;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private static String body(String email, String password) {
        return "{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}";
    }

    private String loginToken(String email, String password) throws Exception {
        String json = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(body(email, password)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(json, "$.token");
    }

    @Test
    void connexionReussie_200_avecJetonEtUtilisateur() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(body("enseignant@usms.ac.ma", "Campus2026")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.expiresIn").value(3600))
                .andExpect(jsonPath("$.user.email").value("enseignant@usms.ac.ma"))
                .andExpect(jsonPath("$.user.role").value("ENSEIGNANT"))
                .andExpect(jsonPath("$.user.passwordHash").doesNotExist());
    }

    @Test
    void jetonSigneAvecLesClaimsAttendus() throws Exception {
        Jwt jwt = jwtDecoder.decode(loginToken("admin@usms.ac.ma", "Admin2026"));

        assertThat(jwt.getClaimAsString("iss")).isEqualTo("smartcampus");
        assertThat(jwt.getSubject()).isNotBlank();
        assertThat(jwt.getId()).isNotBlank();
        assertThat(jwt.getClaimAsString("email")).isEqualTo("admin@usms.ac.ma");
        assertThat(jwt.getClaimAsString("role")).isEqualTo("ADMIN");
        assertThat(jwt.getHeaders()).containsEntry("alg", "HS256");
        assertThat(jwt.getExpiresAt()).isAfter(jwt.getIssuedAt());
    }

    @Test
    void mauvaisMotDePasse_401_avecMessageDuTicket() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(body("etudiant@usms.ac.ma", "faux")))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value(LoginService.ERROR_MESSAGE))
                .andExpect(jsonPath("$.token").doesNotExist());
    }

    @Test
    void compteInactifEtEmailInconnu_memeReponseQuUnMauvaisMotDePasse() throws Exception {
        String wrongPassword = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(body("etudiant@usms.ac.ma", "faux")))
                .andExpect(status().isUnauthorized())
                .andReturn().getResponse().getContentAsString();
        String inactive = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(body("ancien@usms.ac.ma", "Secret123")))
                .andExpect(status().isUnauthorized())
                .andReturn().getResponse().getContentAsString();
        String unknown = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(body("inconnu@usms.ac.ma", "Secret123")))
                .andExpect(status().isUnauthorized())
                .andReturn().getResponse().getContentAsString();

        assertThat(inactive).isEqualTo(wrongPassword).doesNotContain("INACTIVE");
        assertThat(unknown).isEqualTo(wrongPassword);
    }

    @Test
    void domaineNonInstitutionnel_400() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(body("etudiant@gmail.com", "Secret123")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(AuthController.FORMAT_MESSAGE));
    }

    @Test
    void troisiemeEchec_423_puisVerrouilleMemeAvecLeBonMotDePasse() throws Exception {
        String email = "verrou-" + UUID.randomUUID() + "@usms.ac.ma";
        users.save(new User(email, passwordEncoder.encode("Secret123"), Role.ETUDIANT, true));

        for (int i = 1; i < LoginAttemptService.MAX_ATTEMPTS; i++) {
            mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(body(email, "faux")))
                    .andExpect(status().isUnauthorized());
        }
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(body(email, "faux")))
                .andExpect(status().isLocked())
                .andExpect(jsonPath("$.detail").value(AuthController.LOCKED_MESSAGE));
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(body(email, "Secret123")))
                .andExpect(status().isLocked());
    }

    @Test
    void me_avecJeton_renvoieLUtilisateurConnecte() throws Exception {
        String token = loginToken("etudiant@usms.ac.ma", "Secret123");
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("etudiant@usms.ac.ma"))
                .andExpect(jsonPath("$.role").value("ETUDIANT"))
                .andExpect(jsonPath("$.lastLoginAt").isNotEmpty());
    }

    @Test
    void me_sansJeton_401() throws Exception {
        mvc.perform(get("/api/auth/me")).andExpect(status().isUnauthorized());
    }
}
