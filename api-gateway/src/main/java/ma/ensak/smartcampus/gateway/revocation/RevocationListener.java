package ma.ensak.smartcampus.gateway.revocation;

import java.time.Instant;
import java.util.UUID;

import org.springframework.amqp.core.AnonymousQueue;
import org.springframework.amqp.core.Base64UrlNamingStrategy;
import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.stereotype.Component;

import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * Reçoit les révocations publiées par auth-service. Chaque instance de la gateway a sa propre file
 * temporaire : toutes les instances reçoivent chaque révocation.
 */
@Component
public class RevocationListener {

    static final String EXCHANGE = "smartcampus.events";
    static final String TOKEN_REVOKED = "auth.token-revoked";

    private final RevokedTokens revokedTokens;

    public RevocationListener(RevokedTokens revokedTokens) {
        this.revokedTokens = revokedTokens;
    }

    @RabbitListener(queues = "#{revocationQueue.name}")
    public void onTokenRevoked(RevocationMessage message) {
        if (message.data() != null) {
            revokedTokens.revoke(message.data().tokenId(), message.data().expiresAt());
        }
    }

    public record RevocationMessage(UUID eventId, String type, Instant occurredAt, Revocation data) {
    }

    public record Revocation(String tokenId, Instant expiresAt) {
    }

    @Configuration(proxyBeanMethods = false)
    static class Queues {

        @Bean
        TopicExchange smartcampusEventsExchange() {
            return new TopicExchange(EXCHANGE);
        }

        @Bean
        Queue revocationQueue() {
            return new AnonymousQueue(new Base64UrlNamingStrategy("api-gateway.revocations."));
        }

        @Bean
        Binding revocationBinding(Queue revocationQueue, TopicExchange smartcampusEventsExchange) {
            return BindingBuilder.bind(revocationQueue).to(smartcampusEventsExchange).with(TOKEN_REVOKED);
        }

        /** Le type du message est déduit du paramètre du listener : la gateway ne dépend pas de common. */
        @Bean
        MessageConverter jsonMessageConverter(ObjectMapper mapper) {
            Jackson2JsonMessageConverter converter = new Jackson2JsonMessageConverter(mapper);
            converter.setAlwaysConvertToInferredType(true);
            return converter;
        }
    }
}
