package ma.ensak.smartcampus.common.events;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.Test;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.core.ParameterizedTypeReference;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;

import ma.ensak.smartcampus.common.events.Events.RoomDeactivated;

class EventEnvelopeJsonTest {

    private final Jackson2JsonMessageConverter converter = new Jackson2JsonMessageConverter(
            new ObjectMapper().findAndRegisterModules().disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS));

    @Test
    void formatJsonDuMessage() {
        EventEnvelope<RoomDeactivated> envelope = EventEnvelope.of(Events.ROOM_DEACTIVATED,
                new RoomDeactivated(12L, "A-101"));

        Message message = converter.toMessage(envelope, new MessageProperties());
        String json = new String(message.getBody(), StandardCharsets.UTF_8);

        assertThat(json)
                .contains("\"eventId\":\"" + envelope.eventId() + "\"")
                .contains("\"type\":\"room.deactivated\"")
                .contains("\"occurredAt\":\"")
                .contains("\"data\":{\"roomId\":12,\"roomCode\":\"A-101\"}");
    }

    @Test
    void allerRetour_avecLeTypeDesDonnees() {
        EventEnvelope<RoomDeactivated> sent = EventEnvelope.of(Events.ROOM_DEACTIVATED,
                new RoomDeactivated(12L, "A-101"));
        Message message = converter.toMessage(sent, new MessageProperties());

        Object received = converter.fromMessage(message,
                new ParameterizedTypeReference<EventEnvelope<RoomDeactivated>>() { });

        assertThat(received).isEqualTo(sent);
    }
}
