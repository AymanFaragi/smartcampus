package ma.ensak.smartcampus.room.events;

import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.core.Declarables;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import ma.ensak.smartcampus.common.events.EventEnvelope;
import ma.ensak.smartcampus.common.events.EventQueues;
import ma.ensak.smartcampus.common.events.Events;
import ma.ensak.smartcampus.common.events.ProcessedEventStore;

@Component
public class IncidentEventsListener {

    public static final String QUEUE = "room-service.incident-events";

    private static final Logger log = LoggerFactory.getLogger(IncidentEventsListener.class);

    private final ProcessedEventStore processedEvents;

    public IncidentEventsListener(ProcessedEventStore processedEvents) {
        this.processedEvents = processedEvents;
    }

    @RabbitListener(queues = QUEUE)
    @Transactional
    public void onIncidentEvent(EventEnvelope<Map<String, Object>> event) {
        handle(event);
    }

    boolean handle(EventEnvelope<Map<String, Object>> event) {
        if (!processedEvents.markProcessed(event.eventId())) {
            log.info("Événement déjà traité, ignoré : {}", event.eventId());
            return false;
        }
        log.info("Événement reçu : {} salle {}", event.type(), event.data().get("roomId"));
        return true;
    }

    @Configuration(proxyBeanMethods = false)
    static class Queues {

        @Bean
        Declarables incidentEventsQueue() {
            return EventQueues.durableWithDeadLetter(QUEUE, Events.ALL_INCIDENT_EVENTS);
        }
    }
}
