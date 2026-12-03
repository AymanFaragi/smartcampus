package ma.ensak.smartcampus.booking.events;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.Declarables;
import org.springframework.amqp.core.Queue;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import ma.ensak.smartcampus.common.events.EventEnvelope;
import ma.ensak.smartcampus.common.events.Events;
import ma.ensak.smartcampus.common.events.Events.RoomDeactivated;

@SpringBootTest
class RoomEventsListenerTest {

    @Autowired
    private RoomEventsListener listener;

    @Autowired
    private List<Declarables> declarables;

    @Test
    void memeEvenementRecuDeuxFois_traiteUneSeuleFois() {
        EventEnvelope<RoomDeactivated> event = EventEnvelope.of(Events.ROOM_DEACTIVATED,
                new RoomDeactivated(12L, "A-101"));

        assertThat(listener.handle(event)).isTrue();
        assertThat(listener.handle(event)).isFalse();
    }

    @Test
    void fileLieeARoomDeactivated_avecFileDeRejet() {
        assertThat(declarables.stream().flatMap(d -> d.getDeclarablesByType(Queue.class).stream()))
                .extracting(Queue::getName)
                .contains(RoomEventsListener.QUEUE, RoomEventsListener.QUEUE + ".dlq");
        assertThat(declarables.stream().flatMap(d -> d.getDeclarablesByType(Binding.class).stream()))
                .anySatisfy(binding -> {
                    assertThat(binding.getExchange()).isEqualTo(Events.EXCHANGE);
                    assertThat(binding.getRoutingKey()).isEqualTo(Events.ROOM_DEACTIVATED);
                    assertThat(binding.getDestination()).isEqualTo(RoomEventsListener.QUEUE);
                });
    }
}
