package ma.ensak.smartcampus.gateway;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import javax.crypto.spec.SecretKeySpec;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.reactive.server.WebTestClient;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import com.sun.net.httpserver.HttpServer;

import ma.ensak.smartcampus.gateway.revocation.RevocationListener;
import ma.ensak.smartcampus.gateway.revocation.RevocationListener.Revocation;
import ma.ensak.smartcampus.gateway.revocation.RevocationListener.RevocationMessage;
import ma.ensak.smartcampus.gateway.revocation.RevokedTokens;

@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT,
        properties = {"smartcampus.jwt.secret=" + ApiGatewayTest.SECRET,
                "spring.rabbitmq.listener.simple.auto-startup=false"})
class ApiGatewayTest {

    static final String SECRET = "cle-de-test-uniquement-pour-les-tests-gateway";
    private static final String REVOKED_AT_STARTUP = "revoque-avant-le-demarrage";
    private static final Instant LATER = Instant.now().plus(Duration.ofHours(1));

    private static final Map<String, Map<String, List<String>>> received = new ConcurrentHashMap<>();
    private static final HttpServer backend = startBackend();

    @Autowired
    private WebTestClient client;

    @Autowired
    private RevokedTokens revokedTokens;

    @Autowired
    private RevocationListener revocationListener;

    private static HttpServer startBackend() {
        try {
            HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            server.createContext("/", exchange -> {
                String path = exchange.getRequestURI().getPath();
                byte[] body;
                if (path.equals("/internal/revoked-tokens")) {
                    body = ("[{\"tokenId\":\"" + REVOKED_AT_STARTUP + "\",\"expiresAt\":\"" + LATER + "\"}]")
                            .getBytes(StandardCharsets.UTF_8);
                } else {
                    received.put(path, Map.copyOf(exchange.getRequestHeaders()));
                    body = "{\"ok\":true}".getBytes(StandardCharsets.UTF_8);
                }
                exchange.getResponseHeaders().add("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, body.length);
                exchange.getResponseBody().write(body);
                exchange.close();
            });
            server.start();
            return server;
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    @DynamicPropertySource
    static void routes(DynamicPropertyRegistry registry) {
        String url = "http://127.0.0.1:" + backend.getAddress().getPort();
        registry.add("AUTH_SERVICE_URL", () -> url);
        registry.add("ROOM_SERVICE_URL", () -> url);
        registry.add("BOOKING_SERVICE_URL", () -> url);
        registry.add("INCIDENT_SERVICE_URL", () -> url);
    }

    @AfterAll
    static void stopBackend() {
        backend.stop(0);
    }

    @BeforeEach
    void reset() {
        received.clear();
    }

    private static String token(String secret, Instant expiresAt) {
        return token(secret, expiresAt, UUID.randomUUID().toString());
    }

    private static String token(String secret, Instant expiresAt, String tokenId) {
        var key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .id(tokenId)
                .issuer("smartcampus")
                .subject("7")
                .claim("email", "etudiant@usms.ac.ma")
                .claim("role", "ETUDIANT")
                .issuedAt(expiresAt.minus(Duration.ofHours(1)))
                .expiresAt(expiresAt)
                .build();
        return new NimbusJwtEncoder(new ImmutableSecret<>(key))
                .encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
    }

    private static String validToken() {
        return token(SECRET, Instant.now().plus(Duration.ofMinutes(30)));
    }

    private static List<String> header(String path, String name) {
        return received.getOrDefault(path, Map.of()).entrySet().stream()
                .filter(e -> e.getKey().equalsIgnoreCase(name))
                .flatMap(e -> e.getValue().stream())
                .collect(ArrayList::new, ArrayList::add, ArrayList::addAll);
    }

    @Test
    void connexion_sansJeton_routeeVersAuthService() {
        client.post().uri("/api/auth/login").contentType(MediaType.APPLICATION_JSON).bodyValue("{}")
                .exchange()
                .expectStatus().isOk();
        assertThat(received).containsKey("/api/auth/login");
    }

    @Test
    void routeProtegee_sansJeton_401_etNonTransmise() {
        client.get().uri("/api/rooms").exchange()
                .expectStatus().isUnauthorized()
                .expectHeader().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON);
        assertThat(received).isEmpty();
    }

    @Test
    void jetonExpire_401() {
        client.get().uri("/api/bookings/me")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token(SECRET, Instant.now().minusSeconds(60)))
                .exchange()
                .expectStatus().isUnauthorized();
    }

    @Test
    void signatureInvalide_401() {
        String forged = token("une-autre-cle-secrete-de-plus-de-32-octets", Instant.now().plusSeconds(600));
        client.get().uri("/api/incidents/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + forged)
                .exchange()
                .expectStatus().isUnauthorized();
    }

    @Test
    void jetonValide_routeEtJetonTransmis_enTetesXUserSupprimes() {
        String token = validToken();
        client.get().uri("/api/rooms")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .header("X-User-Role", "ADMIN")
                .header("X-User-Id", "1")
                .exchange()
                .expectStatus().isOk();

        assertThat(header("/api/rooms", "Authorization")).containsExactly("Bearer " + token);
        assertThat(header("/api/rooms", "X-User-Role")).isEmpty();
        assertThat(header("/api/rooms", "X-User-Id")).isEmpty();
    }

    @Test
    void adresseDuClient_transmiseAuService() {
        client.post().uri("/api/auth/login").contentType(MediaType.APPLICATION_JSON).bodyValue("{}")
                .header("X-Forwarded-For", "41.250.1.2")
                .exchange()
                .expectStatus().isOk();

        assertThat(header("/api/auth/login", "X-Forwarded-For")).singleElement().asString()
                .startsWith("41.250.1.2,");
    }

    @Test
    void chaqueServiceAUneRoute() {
        String token = validToken();
        for (String path : List.of("/api/auth/me", "/api/rooms/1", "/api/bookings/me", "/api/incidents/me")) {
            client.get().uri(path).header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                    .exchange()
                    .expectStatus().isOk();
            assertThat(received).containsKey(path);
        }
    }

    @Test
    void cheminsInternes_jamaisRoutes() {
        client.get().uri("/internal/rooms/1")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken())
                .exchange()
                .expectStatus().isForbidden();
        assertThat(received).isEmpty();
    }

    @Test
    void santeSansJeton_200() {
        client.get().uri("/actuator/health/liveness").exchange().expectStatus().isOk();
    }

    @Test
    void cors_origineAngularAutorisee() {
        client.options().uri("/api/rooms")
                .header(HttpHeaders.ORIGIN, "http://localhost:4200")
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")
                .exchange()
                .expectStatus().isOk()
                .expectHeader().valueEquals(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:4200");
    }

    @Test
    void jetonRevoqueParEvenement_401_etNonTransmis() {
        String tokenId = UUID.randomUUID().toString();
        String token = token(SECRET, LATER, tokenId);
        revocationListener.onTokenRevoked(new RevocationMessage(UUID.randomUUID(), "auth.token-revoked",
                Instant.now(), new Revocation(tokenId, LATER)));

        client.get().uri("/api/rooms").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .exchange()
                .expectStatus().isUnauthorized();
        assertThat(received).isEmpty();
    }

    @Test
    void jetonRevoqueAvantLeDemarrage_synchroniseDepuisAuthService_401() throws InterruptedException {
        for (int i = 0; i < 50 && !revokedTokens.isRevoked(REVOKED_AT_STARTUP); i++) {
            Thread.sleep(100);
        }
        client.get().uri("/api/rooms")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token(SECRET, LATER, REVOKED_AT_STARTUP))
                .exchange()
                .expectStatus().isUnauthorized();
    }

    @Test
    void deconnexion_avecJetonInvalide_transmiseQuandMeme() {
        client.post().uri("/api/auth/logout").header(HttpHeaders.AUTHORIZATION, "Bearer jeton-invalide")
                .exchange()
                .expectStatus().isOk();
        assertThat(header("/api/auth/logout", "Authorization")).containsExactly("Bearer jeton-invalide");
    }
}
