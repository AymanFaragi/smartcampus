package ma.ensak.smartcampus.auth.controller;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import ma.ensak.smartcampus.auth.repository.RevokedTokenRepository;

@RestController
public class RevokedTokenController {

    private final RevokedTokenRepository revokedTokens;
    private final Clock clock;

    public RevokedTokenController(RevokedTokenRepository revokedTokens, Clock clock) {
        this.revokedTokens = revokedTokens;
        this.clock = clock;
    }

    @GetMapping("/internal/revoked-tokens")
    public List<RevokedTokenView> activeRevocations() {
        return revokedTokens.findByExpiresAtAfter(LocalDateTime.now(clock)).stream()
                .map(token -> new RevokedTokenView(token.getTokenId(), token.getExpiresAt().toInstant(ZoneOffset.UTC)))
                .toList();
    }

    public record RevokedTokenView(String tokenId, Instant expiresAt) {
    }
}
