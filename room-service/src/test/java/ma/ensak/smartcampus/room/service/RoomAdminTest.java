package ma.ensak.smartcampus.room.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.startsWith;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.EnumSet;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import ma.ensak.smartcampus.common.events.EventEnvelope;
import ma.ensak.smartcampus.common.events.Events;
import ma.ensak.smartcampus.room.entity.Equipment;
import ma.ensak.smartcampus.room.entity.Room;
import ma.ensak.smartcampus.room.entity.RoomType;
import ma.ensak.smartcampus.room.repository.RoomRepository;

@SpringBootTest
@AutoConfigureMockMvc
class RoomAdminTest {

    private static final String A_204 = """
            {"code":" a-204 ","name":"Labo informatique","building":"a","floor":2,"capacity":30,
             "type":"LABO","equipment":["ORDINATEURS","PROJECTEUR"]}
            """;

    @Autowired
    private MockMvc mvc;

    @Autowired
    private RoomRepository rooms;

    @MockitoBean
    private RabbitTemplate amqp;

    private static JwtRequestPostProcessor as(String role) {
        return jwt().jwt(token -> token.subject("1").claim("email", "x@usms.ac.ma").claim("role", role))
                .authorities(new SimpleGrantedAuthority("ROLE_" + role));
    }

    private Room save(String code) {
        return rooms.save(new Room(code, "Salle " + code, "B", 1, 32, RoomType.SALLE_COURS,
                EnumSet.of(Equipment.TABLEAU_BLANC)));
    }

    @BeforeEach
    @AfterEach
    void vider() {
        rooms.deleteAll();
        clearInvocations(amqp);
    }

    @Test
    void creation_201_codeEnMajuscules() throws Exception {
        mvc.perform(post("/api/rooms").with(as("ADMIN")).contentType(MediaType.APPLICATION_JSON).content(A_204))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", startsWith("/api/rooms/")))
                .andExpect(jsonPath("$.code").value("A-204"))
                .andExpect(jsonPath("$.building").value("A"))
                .andExpect(jsonPath("$.equipment[0]").value("PROJECTEUR"))
                .andExpect(jsonPath("$.active").value(true));

        assertThat(rooms.findByCode("A-204")).isPresent();
    }

    @Test
    void creation_codeExistant_409() throws Exception {
        save("A-204");

        mvc.perform(post("/api/rooms").with(as("ADMIN")).contentType(MediaType.APPLICATION_JSON).content(A_204))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value(RoomAdmin.CODE_TAKEN));
    }

    @Test
    void creation_capaciteHorsLimites_400() throws Exception {
        String json = A_204.replace("\"capacity\":30", "\"capacity\":501");

        mvc.perform(post("/api/rooms").with(as("ADMIN")).contentType(MediaType.APPLICATION_JSON).content(json))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Capacité entre 1 et 500"))
                .andExpect(jsonPath("$.errors.capacity").value("Capacité entre 1 et 500"));
    }

    @Test
    void creation_champsManquants_400() throws Exception {
        mvc.perform(post("/api/rooms").with(as("ADMIN")).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.code").value("Le code est obligatoire"))
                .andExpect(jsonPath("$.errors.type").value("Le type est obligatoire"));
    }

    @Test
    void creation_etudiant_403() throws Exception {
        mvc.perform(post("/api/rooms").with(as("ETUDIANT")).contentType(MediaType.APPLICATION_JSON).content(A_204))
                .andExpect(status().isForbidden());
        assertThat(rooms.count()).isZero();
    }

    @Test
    void modification_200() throws Exception {
        Room room = save("B-102");

        mvc.perform(put("/api/rooms/{id}", room.getId()).with(as("ADMIN")).contentType(MediaType.APPLICATION_JSON)
                        .content(A_204.replace("a-204", "b-102")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Labo informatique"))
                .andExpect(jsonPath("$.type").value("LABO"))
                .andExpect(jsonPath("$.equipment.length()").value(2));

        assertThat(rooms.findById(room.getId()).orElseThrow().getEquipment())
                .containsExactlyInAnyOrder(Equipment.ORDINATEURS, Equipment.PROJECTEUR);
    }

    @Test
    void modification_codeDUneAutreSalle_409() throws Exception {
        save("A-204");
        Room room = save("B-102");

        mvc.perform(put("/api/rooms/{id}", room.getId()).with(as("ADMIN")).contentType(MediaType.APPLICATION_JSON)
                        .content(A_204))
                .andExpect(status().isConflict());
    }

    @Test
    void modification_salleInconnue_404() throws Exception {
        mvc.perform(put("/api/rooms/{id}", 999_999).with(as("ADMIN")).contentType(MediaType.APPLICATION_JSON)
                        .content(A_204))
                .andExpect(status().isNotFound());
    }

    @Test
    void desactivation_publieLEvenement() throws Exception {
        Room room = save("B-102");

        mvc.perform(patch("/api/rooms/{id}/status", room.getId()).with(as("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"active\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));

        assertThat(rooms.findById(room.getId()).orElseThrow().isActive()).isFalse();
        verify(amqp).convertAndSend(eq(Events.EXCHANGE), eq(Events.ROOM_DEACTIVATED),
                argThat((EventEnvelope<?> event) -> event.data()
                        .equals(new Events.RoomDeactivated(room.getId(), "B-102"))));
    }

    @Test
    void desactivationDUneSalleDejaDesactivee_pasDEvenement() throws Exception {
        Room room = save("B-102");
        room.deactivate();
        rooms.save(room);

        mvc.perform(patch("/api/rooms/{id}/status", room.getId()).with(as("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"active\":false}"))
                .andExpect(status().isOk());

        verify(amqp, never()).convertAndSend(any(String.class), any(String.class), any(Object.class));
    }

    @Test
    void reactivation() throws Exception {
        Room room = save("B-102");
        room.deactivate();
        rooms.save(room);

        mvc.perform(patch("/api/rooms/{id}/status", room.getId()).with(as("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"active\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(true));
    }

    @Test
    void statut_enseignant_403() throws Exception {
        Room room = save("B-102");

        mvc.perform(patch("/api/rooms/{id}/status", room.getId()).with(as("ENSEIGNANT"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"active\":false}"))
                .andExpect(status().isForbidden());
        assertThat(rooms.findById(room.getId()).orElseThrow().isActive()).isTrue();
    }

    @Test
    void listeAdministration_avecSallesDesactivees() throws Exception {
        save("A-101");
        Room inactive = save("A-102");
        inactive.deactivate();
        rooms.save(inactive);

        mvc.perform(get("/api/rooms").param("includeInactive", "true").with(as("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(2));
        mvc.perform(get("/api/rooms").param("includeInactive", "true").param("active", "false")
                        .with(as("ADMIN")))
                .andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].code").value("A-102"));
        mvc.perform(get("/api/rooms").param("includeInactive", "true").param("q", "102").with(as("ADMIN")))
                .andExpect(jsonPath("$.total").value(1));
    }

    @Test
    void listeAdministration_etudiant_403() throws Exception {
        mvc.perform(get("/api/rooms").param("includeInactive", "true").with(as("ETUDIANT")))
                .andExpect(status().isForbidden());
    }

    @Test
    void detailSalleDesactivee_visiblePourLAdministration() throws Exception {
        Room room = save("A-102");
        room.deactivate();
        rooms.save(room);

        mvc.perform(get("/api/rooms/{id}", room.getId()).with(as("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));
        mvc.perform(get("/api/rooms/{id}", room.getId()).with(as("ETUDIANT")))
                .andExpect(status().isNotFound());
    }
}
