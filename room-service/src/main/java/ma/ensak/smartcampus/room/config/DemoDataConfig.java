package ma.ensak.smartcampus.room.config;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import org.flywaydb.core.api.Location;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.autoconfigure.flyway.FlywayConfigurationCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Salles de démonstration, créées seulement avec SEED_DEMO_DATA=true. */
@Configuration
public class DemoDataConfig {

    @Bean
    @ConditionalOnProperty(name = "smartcampus.seed-demo-data", havingValue = "true")
    FlywayConfigurationCustomizer demoDataLocation() {
        return configuration -> {
            List<Location> locations = new ArrayList<>(Arrays.asList(configuration.getLocations()));
            locations.add(new Location("classpath:db/demo"));
            configuration.locations(locations.toArray(Location[]::new));
        };
    }
}
