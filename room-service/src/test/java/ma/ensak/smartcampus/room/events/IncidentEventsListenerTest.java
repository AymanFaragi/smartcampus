package ma.ensak.smartcampus.room.events;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.EnumSet;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.core.Declarables;
import org.springframework.amqp.core.Queue;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import ma.ensak.smartcampus.common.events.EventEnvelope;
import ma.ensak.smartcampus.common.events.Events;
import ma.ensak.smartcampus.room.entity.Equipment;
import ma.ensak.smartcampus.room.entity.Room;
import ma.ensak.smartcampus.room.repository.RoomRepository;
import ma.ensak.smartcampus.room.entity.RoomType;

@SpringBootTest
class IncidentEventsListenerTest {

    @Autowired
    private IncidentEventsListener listener;

    @Autowired
    private List<Declarables> declarables;

    @Autowired
    private RoomRepository rooms;

    @AfterEach
    void vider() {
        rooms.deleteAll();
    }

    private Room salle() {
        return rooms.save(new Room("C-104", "Salle de cours", "C", 1, 40, RoomType.SALLE_COURS,
                EnumSet.noneOf(Equipment.class)));
    }

    private void recevoir(String type, Room room) {
        listener.handle(EventEnvelope.of(type, Map.of("incidentId", 1, "roomId", room.getId())));
    }

    private int problemes(Room room) {
        return rooms.findById(room.getId()).orElseThrow().getOpenIncidents();
    }

    @Test
    void ouvertureEtCloture_metAJourLeCompteur() {
        Room room = salle();

        recevoir(Events.INCIDENT_OPENED, room);
        recevoir(Events.INCIDENT_OPENED, room);
        assertThat(problemes(room)).isEqualTo(2);

        recevoir(Events.INCIDENT_CLOSED, room);
        assertThat(problemes(room)).isEqualTo(1);
    }

    @Test
    void clotureSansOuverture_compteurResteAZero() {
        Room room = salle();

        recevoir(Events.INCIDENT_CLOSED, room);

        assertThat(problemes(room)).isZero();
    }

    @Test
    void evenementEnDouble_compteUneSeuleFois() {
        Room room = salle();
        EventEnvelope<Map<String, Object>> event = EventEnvelope.of(Events.INCIDENT_OPENED,
                Map.of("incidentId", 1, "roomId", room.getId()));

        listener.handle(event);
        listener.handle(event);

        assertThat(problemes(room)).isEqualTo(1);
    }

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
