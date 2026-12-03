package ma.ensak.smartcampus.common.events;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import java.util.UUID;

import javax.sql.DataSource;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.core.AmqpTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabaseBuilder;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabaseType;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.EnableTransactionManagement;
import org.springframework.transaction.support.TransactionTemplate;

import ma.ensak.smartcampus.common.events.Events.IncidentOpened;

@SpringJUnitConfig(AfterCommitRelayTest.Config.class)
class AfterCommitRelayTest {

    @Configuration
    @EnableTransactionManagement
    static class Config {

        @Bean
        DataSource dataSource() {
            return new EmbeddedDatabaseBuilder().setType(EmbeddedDatabaseType.H2)
                    .setName("relay-" + UUID.randomUUID())
                    .addScript("processed_event.sql")
                    .build();
        }

        @Bean
        PlatformTransactionManager transactionManager(DataSource dataSource) {
            return new DataSourceTransactionManager(dataSource);
        }

        @Bean
        TransactionTemplate transactionTemplate(PlatformTransactionManager transactionManager) {
            return new TransactionTemplate(transactionManager);
        }

        @Bean
        AmqpTemplate amqpTemplate() {
            return mock(AmqpTemplate.class);
        }

        @Bean
        EventPublisher eventPublisher(ApplicationEventPublisher applicationEvents) {
            return new EventPublisher(applicationEvents);
        }

        @Bean
        AfterCommitRelay afterCommitRelay(AmqpTemplate amqp) {
            return new AfterCommitRelay(amqp);
        }

        @Bean
        ProcessedEventStore processedEventStore(DataSource dataSource) {
            return new ProcessedEventStore(new JdbcTemplate(dataSource));
        }
    }

    @Autowired
    private EventPublisher publisher;

    @Autowired
    private AmqpTemplate amqp;

    @Autowired
    private TransactionTemplate transactions;

    @Autowired
    private ProcessedEventStore processedEvents;

    @BeforeEach
    void reset() {
        clearInvocations(amqp);
    }

    @Test
    void transactionValidee_evenementEnvoyeApresLeCommit() {
        EventEnvelope<?> envelope = transactions.execute(status -> {
            EventEnvelope<IncidentOpened> published = publisher.publish(Events.INCIDENT_OPENED,
                    new IncidentOpened(1L, 12L, "EQUIPEMENT"));
            verify(amqp, never()).convertAndSend(anyString(), anyString(), any(Object.class));
            return published;
        });

        verify(amqp).convertAndSend(Events.EXCHANGE, Events.INCIDENT_OPENED, envelope);
    }

    @Test
    void transactionAnnulee_aucunEvenement() {
        transactions.executeWithoutResult(status -> {
            publisher.publish(Events.INCIDENT_OPENED, new IncidentOpened(1L, 12L, "EQUIPEMENT"));
            status.setRollbackOnly();
        });

        verify(amqp, never()).convertAndSend(anyString(), anyString(), any(Object.class));
    }

    @Test
    void horsTransaction_envoiImmediat() {
        publisher.publish(Events.ROOM_DEACTIVATED, new Events.RoomDeactivated(3L, "B-12"));
        verify(amqp).convertAndSend(eq(Events.EXCHANGE), eq(Events.ROOM_DEACTIVATED), any(Object.class));
    }

    @Test
    void evenementDejaTraite_ignoreLaDeuxiemeFois() {
        UUID eventId = UUID.randomUUID();
        assertThat(processedEvents.markProcessed(eventId)).isTrue();
        assertThat(processedEvents.markProcessed(eventId)).isFalse();
        assertThat(processedEvents.markProcessed(UUID.randomUUID())).isTrue();
    }
}
