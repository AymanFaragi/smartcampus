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
import ma.ensak.smartcampus.room.room.Room;
import ma.ensak.smartcampus.room.room.RoomRepository;

@Component
public class IncidentEventsListener {

    public static final String QUEUE = "room-service.incident-events";

    private static final Logger log = LoggerFactory.getLogger(IncidentEventsListener.class);

    private final ProcessedEventStore processedEvents;
    private final RoomRepository rooms;

    public IncidentEventsListener(ProcessedEventStore processedEvents, RoomRepository rooms) {
        this.processedEvents = processedEvents;
        this.rooms = rooms;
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
        Object roomId = event.data().get("roomId");
        if (!(roomId instanceof Number id)) {
            log.warn("Événement sans salle, ignoré : {}", event.eventId());
            return true;
        }
        rooms.findById(id.longValue()).ifPresentOrElse(
                room -> count(event.type(), room),
                () -> log.warn("Salle {} inconnue, événement {} ignoré", roomId, event.eventId()));
        return true;
    }

    /** Tient à jour le nombre de problèmes ouverts affiché sur la salle. */
    private void count(String type, Room room) {
        switch (type) {
            case Events.INCIDENT_OPENED -> room.incidentOpened();
            case Events.INCIDENT_CLOSED -> room.incidentClosed();
            default -> {
                log.info("Événement {} sans effet sur la salle {}", type, room.getCode());
                return;
            }
        }
        rooms.save(room);
    }

    @Configuration(proxyBeanMethods = false)
    static class Queues {

        @Bean
        Declarables incidentEventsQueue() {
            return EventQueues.durableWithDeadLetter(QUEUE, Events.ALL_INCIDENT_EVENTS);
        }
    }
}
