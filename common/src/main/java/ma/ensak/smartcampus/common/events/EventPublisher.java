package ma.ensak.smartcampus.common.events;

import org.springframework.context.ApplicationEventPublisher;

public class EventPublisher {

    private final ApplicationEventPublisher applicationEvents;

    public EventPublisher(ApplicationEventPublisher applicationEvents) {
        this.applicationEvents = applicationEvents;
    }

    public <T> EventEnvelope<T> publish(String type, T data) {
        EventEnvelope<T> envelope = EventEnvelope.of(type, data);
        applicationEvents.publishEvent(envelope);
        return envelope;
    }
}
