package ma.ensak.smartcampus.gateway.revocation;

import java.time.Duration;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;

import ma.ensak.smartcampus.gateway.revocation.RevocationListener.Revocation;
import reactor.util.retry.Retry;

/** Au démarrage, reprend auprès d'auth-service les révocations encore valides (la mémoire repart à vide). */
@Component
public class RevocationSync {

    private static final Logger log = LoggerFactory.getLogger(RevocationSync.class);

    private final WebClient client;
    private final String syncUrl;
    private final RevokedTokens revokedTokens;

    public RevocationSync(WebClient.Builder builder, @Value("${smartcampus.revocation.sync-url}") String syncUrl,
                          RevokedTokens revokedTokens) {
        this.client = builder.build();
        this.syncUrl = syncUrl;
        this.revokedTokens = revokedTokens;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void synchronize() {
        client.get().uri(syncUrl)
                .retrieve()
                .bodyToFlux(Revocation.class)
                .retryWhen(Retry.backoff(5, Duration.ofSeconds(2)))
                .subscribe(
                        revocation -> revokedTokens.revoke(revocation.tokenId(), revocation.expiresAt()),
                        error -> log.warn("Révocations non synchronisées depuis {} : {}", syncUrl, error.getMessage()));
    }
}
