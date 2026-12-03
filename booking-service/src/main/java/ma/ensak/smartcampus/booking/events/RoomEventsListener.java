package ma.ensak.smartcampus.booking.events;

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
import ma.ensak.smartcampus.common.events.Events.RoomDeactivated;
import ma.ensak.smartcampus.common.events.ProcessedEventStore;

@Component
public class RoomEventsListener {

    public static final String QUEUE = "booking-service.room-events";

    private static final Logger log = LoggerFactory.getLogger(RoomEventsListener.class);

    private final ProcessedEventStore processedEvents;

    public RoomEventsListener(ProcessedEventStore processedEvents) {
        this.processedEvents = processedEvents;
    }

    @RabbitListener(queues = QUEUE)
    @Transactional
    public void onRoomDeactivated(EventEnvelope<RoomDeactivated> event) {
        handle(event);
    }

    boolean handle(EventEnvelope<RoomDeactivated> event) {
        if (!processedEvents.markProcessed(event.eventId())) {
            log.info("Événement déjà traité, ignoré : {}", event.eventId());
            return false;
        }
        log.info("Salle désactivée reçue : {} ({})", event.data().roomCode(), event.data().roomId());
        return true;
    }

    @Configuration(proxyBeanMethods = false)
    static class Queues {

        @Bean
        Declarables roomEventsQueue() {
            return EventQueues.durableWithDeadLetter(QUEUE, Events.ROOM_DEACTIVATED);
        }
    }
}
