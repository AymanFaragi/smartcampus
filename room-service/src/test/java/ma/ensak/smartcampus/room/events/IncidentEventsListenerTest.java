package ma.ensak.smartcampus.room.events;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.amqp.core.Declarables;
import org.springframework.amqp.core.Queue;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import ma.ensak.smartcampus.common.events.EventEnvelope;
import ma.ensak.smartcampus.common.events.Events;

@SpringBootTest
class IncidentEventsListenerTest {

    @Autowired
    private IncidentEventsListener listener;

    @Autowired
    private List<Declarables> declarables;

    @Test
    void memeEvenementRecuDeuxFois_traiteUneSeuleFois() {
        EventEnvelope<Map<String, Object>> event = EventEnvelope.of(Events.INCIDENT_OPENED,
                Map.of("incidentId", 1, "roomId", 12, "category", "EQUIPEMENT"));

        assertThat(listener.handle(event)).isTrue();
        assertThat(listener.handle(event)).isFalse();
    }

    @Test
    void fileEtFileDeRejetDeclarees() {
        assertThat(declarables.stream().flatMap(d -> d.getDeclarablesByType(Queue.class).stream()))
                .extracting(Queue::getName)
                .contains(IncidentEventsListener.QUEUE, IncidentEventsListener.QUEUE + ".dlq");
    }
}
