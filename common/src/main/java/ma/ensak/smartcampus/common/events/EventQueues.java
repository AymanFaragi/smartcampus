package ma.ensak.smartcampus.common.events;

import java.util.ArrayList;
import java.util.List;

import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Declarable;
import org.springframework.amqp.core.Declarables;
import org.springframework.amqp.core.DirectExchange;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;

public final class EventQueues {

    private EventQueues() {
    }

    public static String deadLetterQueue(String queue) {
        return queue + ".dlq";
    }

    public static Declarables durableWithDeadLetter(String queue, String... routingKeys) {
        String dlq = deadLetterQueue(queue);
        Queue main = QueueBuilder.durable(queue)
                .deadLetterExchange(Events.DEAD_LETTER_EXCHANGE)
                .deadLetterRoutingKey(dlq)
                .build();
        Queue dead = QueueBuilder.durable(dlq).build();
        TopicExchange exchange = new TopicExchange(Events.EXCHANGE);
        DirectExchange deadLetterExchange = new DirectExchange(Events.DEAD_LETTER_EXCHANGE);

        List<Declarable> declarables = new ArrayList<>(List.of(main, dead,
                BindingBuilder.bind(dead).to(deadLetterExchange).with(dlq)));
        for (String routingKey : routingKeys) {
            Binding binding = BindingBuilder.bind(main).to(exchange).with(routingKey);
            declarables.add(binding);
        }
        return new Declarables(declarables);
    }
}
