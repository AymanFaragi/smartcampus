package ma.ensak.smartcampus.incident.incident;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDateTime;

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

@SpringBootTest
@AutoConfigureMockMvc
class HandleIncidentsTest {

    private static final LocalDateTime T0 = LocalDateTime.of(2026, 12, 7, 9, 0);

    @Autowired
    private MockMvc mvc;

    @Autowired
    private IncidentRepository incidents;

    @MockitoBean
    private RoomClient rooms;

    @MockitoBean
    private RabbitTemplate amqp;

    private Incident incident;

    @BeforeEach
    void reset() {
        incidents.deleteAll();
        clearInvocations(amqp);
        incident = incidents.save(new Incident(12L, "A-101", 7L, Tokens.email(7), IncidentCategory.EQUIPEMENT,
                "Le projecteur ne s'allume plus", T0));
    }

    private ResultActions update(String token, String json) throws Exception {
        return mvc.perform(patch("/api/incidents/{id}", incident.getId()).header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private Incident reload() {
        return incidents.findById(incident.getId()).orElseThrow();
    }

    @Test
    void listeAdministration_avecLAuteur_etFiltreParStatut() throws Exception {
        Incident other = incidents.save(new Incident(13L, "B-002", 8L, Tokens.email(8), IncidentCategory.PROPRETE,
                "Tables sales au fond", T0.plusHours(1)));
        other.startHandling();
        incidents.save(other);

        mvc.perform(get("/api/incidents").header("Authorization", Tokens.admin(1)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].roomCode").value("B-002"))
                .andExpect(jsonPath("$[0].reporterEmail").value(Tokens.email(8)));
        mvc.perform(get("/api/incidents").param("status", "OUVERT").header("Authorization", Tokens.admin(1)))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].roomCode").value("A-101"));
        mvc.perform(get("/api/incidents").param("status", "OUVERT", "EN_COURS")
                        .header("Authorization", Tokens.admin(1)))
                .andExpect(jsonPath("$.length()").value(2));
    }

    @Test
    void listeAdministration_etudiantOuEnseignant_403() throws Exception {
        mvc.perform(get("/api/incidents").header("Authorization", Tokens.student(7)))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/incidents").header("Authorization", Tokens.teacher(8)))
                .andExpect(status().isForbidden());
    }

    @Test
    void priseEnCharge_puisResolution_unSeulEvenementDeCloture() throws Exception {
        update(Tokens.admin(1), "{\"status\":\"EN_COURS\",\"priority\":\"HAUTE\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("EN_COURS"))
                .andExpect(jsonPath("$.priority").value("HAUTE"))
                .andExpect(jsonPath("$.resolvedAt").doesNotExist());
        verify(amqp, never()).convertAndSend(anyString(), anyString(), any(Object.class));

        update(Tokens.admin(1), "{\"status\":\"RESOLU\",\"comment\":\"Lampe du projecteur changée\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESOLU"))
                .andExpect(jsonPath("$.adminComment").value("Lampe du projecteur changée"))
                .andExpect(jsonPath("$.resolvedAt").isNotEmpty());

        verify(amqp, times(1)).convertAndSend(eq(Events.EXCHANGE), eq(Events.INCIDENT_CLOSED),
                argThat((EventEnvelope<?> event) -> event.data()
                        .equals(new Events.IncidentClosed(incident.getId(), 12L, "RESOLU"))));
    }

    @Test
    void rejetSansRaison_400_etRienNeChange() throws Exception {
        update(Tokens.admin(1), "{\"status\":\"REJETE\",\"comment\":\"   \"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(IncidentService.REJECT_REASON));
        assertThat(reload().getStatus()).isEqualTo(IncidentStatus.OUVERT);
    }

    @Test
    void rejetAvecRaison_clos() throws Exception {
        update(Tokens.admin(1), "{\"status\":\"REJETE\",\"comment\":\"Projecteur testé, il fonctionne\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJETE"));
        verify(amqp).convertAndSend(eq(Events.EXCHANGE), eq(Events.INCIDENT_CLOSED), any(Object.class));
    }

    @Test
    void signalementClos_409() throws Exception {
        update(Tokens.admin(1), "{\"status\":\"RESOLU\"}").andExpect(status().isOk());

        update(Tokens.admin(1), "{\"priority\":\"BASSE\"}")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value(IncidentService.ALREADY_CLOSED));
    }

    @Test
    void retourALEtatOuvert_409() throws Exception {
        update(Tokens.admin(1), "{\"status\":\"EN_COURS\"}").andExpect(status().isOk());

        update(Tokens.admin(1), "{\"status\":\"OUVERT\"}")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value(IncidentService.NO_REOPEN));
    }

    @Test
    void signalementInconnu_404() throws Exception {
        mvc.perform(patch("/api/incidents/{id}", 999_999).header("Authorization", Tokens.admin(1))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"EN_COURS\"}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void traitementParUnEtudiant_403() throws Exception {
        update(Tokens.student(7), "{\"status\":\"RESOLU\"}").andExpect(status().isForbidden());
        assertThat(reload().getStatus()).isEqualTo(IncidentStatus.OUVERT);
    }
}
