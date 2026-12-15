package ma.ensak.smartcampus.incident.incident;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;

import javax.crypto.spec.SecretKeySpec;

import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

import com.nimbusds.jose.jwk.source.ImmutableSecret;

import ma.ensak.smartcampus.common.security.CurrentUser;

final class Tokens {

    static final String SECRET = "cle-de-test-uniquement-pour-les-tests-incident-service";

    private Tokens() {
    }

    static String student(long id) {
        return bearer(id, "ETUDIANT");
    }

    static String teacher(long id) {
        return bearer(id, "ENSEIGNANT");
    }

    static String admin(long id) {
        return bearer(id, "ADMIN");
    }

    static String email(long userId) {
        return "user" + userId + "@usms.ac.ma";
    }

    private static String bearer(long userId, String role) {
        var key = new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        var encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer("smartcampus")
                .subject(String.valueOf(userId))
                .claim(CurrentUser.EMAIL_CLAIM, email(userId))
                .claim(CurrentUser.ROLE_CLAIM, role)
                .issuedAt(now)
                .expiresAt(now.plus(Duration.ofMinutes(30)))
                .build();
        return "Bearer " + encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(),
                claims)).getTokenValue();
    }
}
