package ma.ensak.smartcampus.common.events;

import org.springframework.amqp.core.AmqpTemplate;
import org.springframework.amqp.core.DirectExchange;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.amqp.RabbitAutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.autoconfigure.jdbc.JdbcTemplateAutoConfiguration;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;

import com.fasterxml.jackson.databind.ObjectMapper;

@AutoConfiguration(before = RabbitAutoConfiguration.class, after = JdbcTemplateAutoConfiguration.class)
@ConditionalOnClass(AmqpTemplate.class)
public class EventsAutoConfiguration {

    @Bean
    TopicExchange smartcampusEventsExchange() {
        return new TopicExchange(Events.EXCHANGE);
    }

    @Bean
    DirectExchange smartcampusDeadLetterExchange() {
        return new DirectExchange(Events.DEAD_LETTER_EXCHANGE);
    }

    @Bean
    @ConditionalOnMissingBean(MessageConverter.class)
    MessageConverter jsonMessageConverter(ObjectMapper mapper) {
        return new Jackson2JsonMessageConverter(mapper);
    }

    @Bean
    EventPublisher eventPublisher(ApplicationEventPublisher applicationEvents) {
        return new EventPublisher(applicationEvents);
    }

    @Bean
    AfterCommitRelay afterCommitRelay(AmqpTemplate amqp) {
        return new AfterCommitRelay(amqp);
    }

    @Configuration(proxyBeanMethods = false)
    @ConditionalOnClass(JdbcTemplate.class)
    static class Idempotency {

        @Bean
        @ConditionalOnBean(JdbcTemplate.class)
        ProcessedEventStore processedEventStore(JdbcTemplate jdbc) {
            return new ProcessedEventStore(jdbc);
        }
    }
}
