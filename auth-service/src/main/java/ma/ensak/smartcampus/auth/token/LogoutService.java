package ma.ensak.smartcampus.auth.token;

import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import ma.ensak.smartcampus.common.events.EventPublisher;
import ma.ensak.smartcampus.common.events.Events;
import ma.ensak.smartcampus.common.events.Events.TokenRevoked;

/** Déconnexion : le jeton est révoqué jusqu'à son expiration et la gateway en est prévenue. */
@Service
public class LogoutService {

    private static final Logger log = LoggerFactory.getLogger(LogoutService.class);

    private final JwtDecoder jwtDecoder;
    private final RevokedTokenRepository revokedTokens;
    private final EventPublisher events;
    private final Clock clock;

    public LogoutService(JwtDecoder jwtDecoder, RevokedTokenRepository revokedTokens, EventPublisher events,
                         Clock clock) {
        this.jwtDecoder = jwtDecoder;
        this.revokedTokens = revokedTokens;
        this.events = events;
        this.clock = clock;
    }

    /**
     * Révoque le jeton s'il est encore valide. Un jeton absent, invalide, expiré ou déjà révoqué est ignoré :
     * la déconnexion reste sans erreur.
     */
    @Transactional
    public void logout(String token) {
        if (token == null || token.isBlank()) {
            return;
        }
        Jwt jwt;
        try {
            jwt = jwtDecoder.decode(token);
        } catch (JwtException e) {
            return;
        }
        String tokenId = jwt.getId();
        if (tokenId == null || jwt.getExpiresAt() == null || revokedTokens.existsById(tokenId)) {
            return;
        }
        LocalDateTime expiresAt = LocalDateTime.ofInstant(jwt.getExpiresAt(), ZoneOffset.UTC);
        revokedTokens.save(new RevokedToken(tokenId, expiresAt, LocalDateTime.now(clock)));
        events.publish(Events.TOKEN_REVOKED, new TokenRevoked(tokenId, jwt.getExpiresAt()));
    }

    /** Un jeton expiré est refusé de toute façon : sa révocation n'a plus besoin d'être gardée. */
    @Scheduled(fixedDelayString = "PT1H")
    @Transactional
    public void purgeExpired() {
        int deleted = revokedTokens.deleteExpired(LocalDateTime.now(clock));
        if (deleted > 0) {
            log.info("{} révocations expirées supprimées", deleted);
        }
    }
}
