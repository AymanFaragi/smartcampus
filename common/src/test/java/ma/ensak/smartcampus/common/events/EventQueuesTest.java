package ma.ensak.smartcampus.common.events;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.Declarables;
import org.springframework.amqp.core.Queue;

class EventQueuesTest {

    @Test
    void fileDurableAvecFileDeRejet() {
        Declarables declarables = EventQueues.durableWithDeadLetter("booking-service.room-events",
                Events.ROOM_DEACTIVATED);

        List<Queue> queues = declarables.getDeclarablesByType(Queue.class);
        assertThat(queues).extracting(Queue::getName)
                .containsExactly("booking-service.room-events", "booking-service.room-events.dlq");
        assertThat(queues).allMatch(Queue::isDurable);

        Queue main = queues.get(0);
        assertThat(main.getArguments())
                .containsEntry("x-dead-letter-exchange", Events.DEAD_LETTER_EXCHANGE)
                .containsEntry("x-dead-letter-routing-key", "booking-service.room-events.dlq");
    }

    @Test
    void liaisons_versLExchangeEtLaFileDeRejet() {
        Declarables declarables = EventQueues.durableWithDeadLetter("room-service.incident-events",
                Events.ALL_INCIDENT_EVENTS);

        assertThat(declarables.getDeclarablesByType(Binding.class))
                .extracting(Binding::getExchange, Binding::getRoutingKey, Binding::getDestination)
                .containsExactlyInAnyOrder(
                        org.assertj.core.groups.Tuple.tuple(Events.DEAD_LETTER_EXCHANGE,
                                "room-service.incident-events.dlq", "room-service.incident-events.dlq"),
                        org.assertj.core.groups.Tuple.tuple(Events.EXCHANGE, "incident.*",
                                "room-service.incident-events"));
    }
}
