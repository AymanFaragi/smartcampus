package ma.ensak.smartcampus.incident.incident;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.startsWith;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import ma.ensak.smartcampus.common.events.EventEnvelope;
import ma.ensak.smartcampus.common.events.Events;
import ma.ensak.smartcampus.incident.room.RoomClient;
import ma.ensak.smartcampus.incident.room.RoomInfo;

@SpringBootTest
@AutoConfigureMockMvc
class ReportIncidentTest {

    private static final long ROOM = 12L;

    @Autowired
    private MockMvc mvc;

    @Autowired
    private IncidentRepository incidents;

    @MockitoBean
    private RoomClient rooms;

    @MockitoBean
    private RabbitTemplate amqp;

    @BeforeEach
    void reset() {
        incidents.deleteAll();
        clearInvocations(amqp);
        when(rooms.findRoom(eq(ROOM), anyString())).thenReturn(Optional.of(new RoomInfo(ROOM, "A-101", true)));
    }

    private static String body(long roomId, String category, String description) {
        return """
                {"roomId":%d,"category":"%s","description":"%s"}
                """.formatted(roomId, category, description);
    }

    private ResultActions report(String token, String json) throws Exception {
        return mvc.perform(post("/api/incidents").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }

    @Test
    void signalement_201_ouvertPrioriteNormale_etSallePrevenue() throws Exception {
        report(Tokens.student(7), body(ROOM, "EQUIPEMENT", "  Le projecteur ne s'allume plus  "))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", startsWith("/api/incidents/")))
                .andExpect(jsonPath("$.roomCode").value("A-101"))
                .andExpect(jsonPath("$.category").value("EQUIPEMENT"))
                .andExpect(jsonPath("$.description").value("Le projecteur ne s'allume plus"))
                .andExpect(jsonPath("$.status").value("OUVERT"))
                .andExpect(jsonPath("$.priority").value("NORMALE"))
                .andExpect(jsonPath("$.reporterEmail").doesNotExist());

        Incident saved = incidents.findAll().get(0);
        assertThat(saved.getReporterId()).isEqualTo(7L);
        assertThat(saved.getReporterEmail()).isEqualTo(Tokens.email(7));
        verify(amqp).convertAndSend(eq(Events.EXCHANGE), eq(Events.INCIDENT_OPENED),
                argThat((EventEnvelope<?> event) -> event.data()
                        .equals(new Events.IncidentOpened(saved.getId(), ROOM, "EQUIPEMENT"))));
    }

    @Test
    void enseignantPeutAussiSignaler() throws Exception {
        report(Tokens.teacher(8), body(ROOM, "CHAUFFAGE_CLIM", "Il fait 12 degrés dans la salle"))
                .andExpect(status().isCreated());
    }

    @Test
    void descriptionTropCourte_400_avecLeChampEnErreur() throws Exception {
        report(Tokens.student(7), body(ROOM, "AUTRE", "   court   "))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.description")
                        .value("La description doit faire entre 10 et 1000 caractères"));
        assertThat(incidents.count()).isZero();
    }

    @Test
    void champsManquants_400() throws Exception {
        report(Tokens.student(7), "{}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.roomId").value("Choisissez une salle"))
                .andExpect(jsonPath("$.errors.category").value("Choisissez une catégorie"))
                .andExpect(jsonPath("$.errors.description").value("Décrivez le problème"));
    }

    @Test
    void salleInconnue_404() throws Exception {
        when(rooms.findRoom(eq(99L), anyString())).thenReturn(Optional.empty());

        report(Tokens.student(7), body(99, "PROPRETE", "Poubelles pleines depuis lundi"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value(IncidentService.ROOM_NOT_FOUND));
    }

    @Test
    void salleDesactivee_409() throws Exception {
        when(rooms.findRoom(eq(ROOM), anyString())).thenReturn(Optional.of(new RoomInfo(ROOM, "A-101", false)));

        report(Tokens.admin(1), body(ROOM, "PROPRETE", "Poubelles pleines depuis lundi"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value(IncidentService.ROOM_INACTIVE));
    }

    @Test
    void memeProblemeEncoreOuvert_409_maisAutreCategorieAcceptee() throws Exception {
        report(Tokens.student(7), body(ROOM, "EQUIPEMENT", "Le projecteur ne s'allume plus"))
                .andExpect(status().isCreated());

        report(Tokens.student(7), body(ROOM, "EQUIPEMENT", "Toujours aucun affichage au projecteur"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value(IncidentService.ALREADY_REPORTED));
        report(Tokens.student(7), body(ROOM, "ELECTRICITE", "Les prises du fond ne marchent pas"))
                .andExpect(status().isCreated());
        report(Tokens.student(9), body(ROOM, "EQUIPEMENT", "Le projecteur ne s'allume plus"))
                .andExpect(status().isCreated());
    }

    @Test
    void sansJeton_401_etRienEnregistre() throws Exception {
        mvc.perform(post("/api/incidents").contentType(MediaType.APPLICATION_JSON)
                        .content(body(ROOM, "AUTRE", "Un problème quelconque ici")))
                .andExpect(status().isUnauthorized());
        assertThat(incidents.count()).isZero();
        verify(amqp, never()).convertAndSend(anyString(), anyString(), any(Object.class));
    }
}
