package ma.ensak.smartcampus.room;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.EnumSet;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

import ma.ensak.smartcampus.room.room.Equipment;
import ma.ensak.smartcampus.room.room.Room;
import ma.ensak.smartcampus.room.room.RoomRepository;
import ma.ensak.smartcampus.room.room.RoomType;

@SpringBootTest
@AutoConfigureMockMvc
class RoomServiceApplicationTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private RoomRepository rooms;

    @Test
    void schemaFlywayConformeAuxEntites_salleEnregistree() {
        Room saved = rooms.save(new Room("A-101", "Salle A101", "A", 1, 40, RoomType.SALLE_COURS,
                EnumSet.of(Equipment.PROJECTEUR, Equipment.TABLEAU_BLANC)));

        Room found = rooms.findByCode("A-101").orElseThrow();
        assertThat(found.getId()).isEqualTo(saved.getId());
        assertThat(found.getEquipment()).containsExactlyInAnyOrder(Equipment.PROJECTEUR, Equipment.TABLEAU_BLANC);
        assertThat(found.isActive()).isTrue();
        assertThat(found.getOpenIncidents()).isZero();
    }

    @Test
    void apiProtegee_sansJeton_401() throws Exception {
        mvc.perform(get("/api/rooms")).andExpect(status().isUnauthorized());
    }
}
