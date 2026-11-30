package ma.ensak.smartcampus.common.security;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;

import javax.crypto.spec.SecretKeySpec;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.web.servlet.MockMvc;

import com.nimbusds.jose.jwk.source.ImmutableSecret;

@SpringBootTest(properties = {
        "smartcampus.jwt.secret=" + SecurityAutoConfigurationTest.SECRET,
        "smartcampus.security.public-paths=/test/public"
})
@AutoConfigureMockMvc
class SecurityAutoConfigurationTest {

    static final String SECRET = "cle-de-test-uniquement-pour-les-tests-unitaires";

    @Autowired
    private MockMvc mvc;

    private static String token(String secret, String issuer, String role, Instant expiresAt) {
        var key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        var encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(issuer)
                .subject("7")
                .claim(CurrentUser.EMAIL_CLAIM, "etudiant@usms.ac.ma")
                .claim(CurrentUser.ROLE_CLAIM, role)
                .issuedAt(expiresAt.minus(Duration.ofHours(1)))
                .expiresAt(expiresAt)
                .build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
    }

    private static String validToken(String role) {
        return token(SECRET, "smartcampus", role, Instant.now().plus(Duration.ofMinutes(30)));
    }

    @Test
    void sansJeton_401_problemDetail() throws Exception {
        mvc.perform(get("/test/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.detail").value("Authentification requise"));
    }

    @Test
    void jetonValide_utilisateurIssuDuJeton() throws Exception {
        mvc.perform(get("/test/me").header("Authorization", "Bearer " + validToken("ETUDIANT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(7))
                .andExpect(jsonPath("$.email").value("etudiant@usms.ac.ma"))
                .andExpect(jsonPath("$.role").value("ETUDIANT"));
    }

    @Test
    void enTeteXUserRoleFalsifie_ignore() throws Exception {
        mvc.perform(get("/test/admin")
                        .header("Authorization", "Bearer " + validToken("ETUDIANT"))
                        .header("X-User-Role", "ADMIN"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value("Accès refusé"));
    }

    @Test
    void signatureInvalide_401() throws Exception {
        String forged = token("une-autre-cle-secrete-de-plus-de-32-octets", "smartcampus", "ADMIN",
                Instant.now().plus(Duration.ofMinutes(30)));
        mvc.perform(get("/test/me").header("Authorization", "Bearer " + forged))
                .andExpect(status().isUnauthorized());
    }
}
