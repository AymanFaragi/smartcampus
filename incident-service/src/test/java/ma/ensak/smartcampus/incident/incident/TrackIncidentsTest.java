package ma.ensak.smartcampus.incident.incident;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDateTime;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import ma.ensak.smartcampus.incident.room.RoomClient;

@SpringBootTest
@AutoConfigureMockMvc
class TrackIncidentsTest {

    private static final LocalDateTime T0 = LocalDateTime.of(2026, 12, 7, 9, 0);

    @Autowired
    private MockMvc mvc;

    @Autowired
    private IncidentRepository incidents;

    @MockitoBean
    private RoomClient rooms;

    @MockitoBean
    private RabbitTemplate amqp;

    private Incident save(long roomId, long reporter, IncidentCategory category, int minutes) {
        return incidents.save(new Incident(roomId, "R-" + roomId, reporter, Tokens.email(reporter), category,
                "Description assez longue", T0.plusMinutes(minutes)));
    }

    @BeforeEach
    void reset() {
        incidents.deleteAll();
    }

    @Test
    void mesSignalements_lesMiensSeulement_duPlusRecentAuPlusAncien_avecLeSuivi() throws Exception {
        save(12, 7, IncidentCategory.EQUIPEMENT, 0);
        Incident closed = save(13, 7, IncidentCategory.PROPRETE, 10);
        closed.comment("Ménage fait ce matin");
        closed.close(IncidentStatus.RESOLU, T0.plusDays(1));
        incidents.save(closed);
        save(12, 8, IncidentCategory.AUTRE, 20);

        mvc.perform(get("/api/incidents/me").header("Authorization", Tokens.student(7)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].roomCode").value("R-13"))
                .andExpect(jsonPath("$[0].status").value("RESOLU"))
                .andExpect(jsonPath("$[0].adminComment").value("Ménage fait ce matin"))
                .andExpect(jsonPath("$[0].resolvedAt").isNotEmpty())
                .andExpect(jsonPath("$[0].reporterEmail").doesNotExist())
                .andExpect(jsonPath("$[1].roomCode").value("R-12"));
    }

    @Test
    void signalementsDUneSalle_seulementCeuxEnCours_sansLAuteur() throws Exception {
        save(12, 7, IncidentCategory.EQUIPEMENT, 0);
        Incident handled = save(12, 8, IncidentCategory.ELECTRICITE, 10);
        handled.startHandling();
        incidents.save(handled);
        Incident rejected = save(12, 9, IncidentCategory.AUTRE, 20);
        rejected.comment("Doublon");
        rejected.close(IncidentStatus.REJETE, T0.plusHours(1));
        incidents.save(rejected);
        save(13, 7, IncidentCategory.PROPRETE, 30);

        mvc.perform(get("/api/incidents/rooms/{id}", 12).header("Authorization", Tokens.student(5)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].status").value("EN_COURS"))
                .andExpect(jsonPath("$[1].status").value("OUVERT"))
                .andExpect(jsonPath("$[0].reporterEmail").doesNotExist());

        mvc.perform(get("/api/incidents/rooms/{id}", 12).header("Authorization", Tokens.admin(1)))
                .andExpect(jsonPath("$[0].reporterEmail").value(Tokens.email(8)));
    }

    @Test
    void sansJeton_401() throws Exception {
        mvc.perform(get("/api/incidents/me")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/incidents/rooms/{id}", 12)).andExpect(status().isUnauthorized());
    }
}
