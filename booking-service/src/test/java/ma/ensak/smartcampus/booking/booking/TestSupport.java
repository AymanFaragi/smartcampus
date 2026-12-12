package ma.ensak.smartcampus.booking.booking;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;

import javax.crypto.spec.SecretKeySpec;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

import com.nimbusds.jose.jwk.source.ImmutableSecret;

import ma.ensak.smartcampus.common.security.CurrentUser;

final class TestSupport {

    static final String SECRET = "cle-de-test-uniquement-pour-les-tests-booking-service";
    static final ZoneId ZONE = ZoneId.of("Africa/Casablanca");
    // Lundi 7 décembre 2026, 9 h
    static final LocalDateTime NOW = LocalDateTime.of(2026, 12, 7, 9, 0);

    private TestSupport() {
    }

    @TestConfiguration
    static class FixedClock {

        @Bean
        @Primary
        Clock fixedClock() {
            return Clock.fixed(NOW.atZone(ZONE).toInstant(), ZONE);
        }
    }

    static String student(long id) {
        return token(id, "ETUDIANT");
    }

    static String teacher(long id) {
        return token(id, "ENSEIGNANT");
    }

    static String admin(long id) {
        return token(id, "ADMIN");
    }

    static String email(long userId) {
        return "user" + userId + "@usms.ac.ma";
    }

    private static String token(long userId, String role) {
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
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
    }
}
