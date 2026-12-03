package ma.ensak.smartcampus.common.events;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.core.AmqpTemplate;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

public class AfterCommitRelay {

    private static final Logger log = LoggerFactory.getLogger(AfterCommitRelay.class);

    private final AmqpTemplate amqp;

    public AfterCommitRelay(AmqpTemplate amqp) {
        this.amqp = amqp;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void relay(EventEnvelope<?> envelope) {
        amqp.convertAndSend(Events.EXCHANGE, envelope.type(), envelope);
        log.info("Événement publié : {} {}", envelope.type(), envelope.eventId());
    }
}
