package ma.ensak.smartcampus.gateway;

import java.nio.charset.StandardCharsets;
import java.util.List;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties("smartcampus")
public record GatewayProperties(Jwt jwt, @DefaultValue Cors cors) {

    public record Jwt(String secret, @DefaultValue("smartcampus") String issuer) {

        private static final int MIN_SECRET_BYTES = 32;

        public Jwt {
            if (secret == null || secret.getBytes(StandardCharsets.UTF_8).length < MIN_SECRET_BYTES) {
                throw new IllegalStateException("JWT_SECRET doit contenir au moins " + MIN_SECRET_BYTES + " caractères");
            }
        }

        public SecretKey secretKey() {
            return new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        }

        @Override
        public String toString() {
            return "Jwt[issuer=" + issuer + "]";
        }
    }

    public record Cors(@DefaultValue("http://localhost:4200") List<String> allowedOrigins) {
    }
}
