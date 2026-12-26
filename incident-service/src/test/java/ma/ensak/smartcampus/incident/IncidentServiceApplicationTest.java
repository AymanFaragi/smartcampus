package ma.ensak.smartcampus.incident;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDateTime;
import java.util.EnumSet;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.web.servlet.MockMvc;

import ma.ensak.smartcampus.common.events.EventPublisher;
import ma.ensak.smartcampus.incident.incident.Incident;
import ma.ensak.smartcampus.incident.incident.IncidentCategory;
import ma.ensak.smartcampus.incident.incident.IncidentPriority;
import ma.ensak.smartcampus.incident.incident.IncidentRepository;
import ma.ensak.smartcampus.incident.incident.IncidentStatus;

@SpringBootTest
@AutoConfigureMockMvc
class IncidentServiceApplicationTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private IncidentRepository incidents;

    @Autowired
    private EventPublisher eventPublisher;

    // La base H2 est partagée avec les autres classes de test
    @BeforeEach
    void setUp() {
        incidents.deleteAll();
    }

    @Test
    void schemaFlywayConformeAuxEntites_signalementOuvertPrioriteNormale() {
        incidents.save(new Incident(12L, "A-101", 7L, "etudiant@usms.ac.ma", IncidentCategory.EQUIPEMENT,
                "Le projecteur ne s'allume plus", LocalDateTime.now()));

        assertThat(incidents.findByRoomIdAndStatusInOrderByCreatedAtDesc(12L,
                EnumSet.of(IncidentStatus.OUVERT, IncidentStatus.EN_COURS)))
                .singleElement()
                .satisfies(incident -> {
                    assertThat(incident.getStatus()).isEqualTo(IncidentStatus.OUVERT);
                    assertThat(incident.getPriority()).isEqualTo(IncidentPriority.NORMALE);
                    assertThat(incident.getResolvedAt()).isNull();
                });
    }

    @Test
    void descriptionTropCourte_refuseeParLaBase() {
        org.junit.jupiter.api.Assertions.assertThrows(DataIntegrityViolationException.class, () ->
                incidents.saveAndFlush(new Incident(12L, "A-101", 7L, "etudiant@usms.ac.ma",
                        IncidentCategory.AUTRE, "court", LocalDateTime.now())));
    }

    @Test
    void publicationDEvenementsDisponible() {
        assertThat(eventPublisher).isNotNull();
    }

    @Test
    void apiProtegee_sansJeton_401() throws Exception {
        mvc.perform(get("/api/incidents/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void santeSansJeton_200() throws Exception {
        mvc.perform(get("/actuator/health/liveness")).andExpect(status().isOk());
        mvc.perform(get("/actuator/health/readiness")).andExpect(status().isOk());
    }
}
