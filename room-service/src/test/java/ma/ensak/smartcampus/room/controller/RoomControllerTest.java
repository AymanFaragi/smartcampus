package ma.ensak.smartcampus.room.controller;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.EnumSet;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.web.servlet.MockMvc;

import ma.ensak.smartcampus.room.entity.Equipment;
import ma.ensak.smartcampus.room.entity.Room;
import ma.ensak.smartcampus.room.entity.RoomType;
import ma.ensak.smartcampus.room.repository.RoomRepository;

@SpringBootTest
@AutoConfigureMockMvc
class RoomControllerTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private RoomRepository rooms;

    private static JwtRequestPostProcessor etudiant() {
        return jwt().jwt(token -> token.subject("7").claim("email", "etudiant@usms.ac.ma").claim("role", "ETUDIANT"))
                .authorities(new SimpleGrantedAuthority("ROLE_ETUDIANT"));
    }

    private Room save(String code, int capacity, Equipment... equipment) {
        return save(code, RoomType.SALLE_COURS, capacity, equipment);
    }

    private Room save(String code, RoomType type, int capacity, Equipment... equipment) {
        EnumSet<Equipment> set = EnumSet.noneOf(Equipment.class);
        set.addAll(List.of(equipment));
        return rooms.save(new Room(code, "Salle " + code, code.substring(0, 1), 1, capacity, type, set));
    }

    @BeforeEach
    @AfterEach
    void vider() {
        rooms.deleteAll();
    }

    @Test
    void liste_sallesActivesTrieesParCode() throws Exception {
        save("B-102", 32, Equipment.TABLEAU_BLANC);
        save("A-204", 30, Equipment.PROJECTEUR, Equipment.ORDINATEURS);

        mvc.perform(get("/api/rooms").with(etudiant()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(2))
                .andExpect(jsonPath("$.items[0].code").value("A-204"))
                .andExpect(jsonPath("$.items[0].building").value("A"))
                .andExpect(jsonPath("$.items[0].capacity").value(30))
                .andExpect(jsonPath("$.items[0].type").value("SALLE_COURS"))
                .andExpect(jsonPath("$.items[0].equipment[0]").value("PROJECTEUR"))
                .andExpect(jsonPath("$.items[0].equipment[1]").value("ORDINATEURS"))
                .andExpect(jsonPath("$.items[0].openIncidents").value(0))
                .andExpect(jsonPath("$.items[1].code").value("B-102"));
    }

    @Test
    void liste_salleDesactiveeAbsente() throws Exception {
        save("A-101", 40);
        Room inactive = save("A-102", 36);
        inactive.deactivate();
        rooms.save(inactive);

        mvc.perform(get("/api/rooms").with(etudiant()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].code").value("A-101"));
    }

    @Test
    void liste_pagination() throws Exception {
        for (int i = 1; i <= 5; i++) {
            save("C-10" + i, 20);
        }

        mvc.perform(get("/api/rooms").param("page", "1").param("size", "2").with(etudiant()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.items[0].code").value("C-103"))
                .andExpect(jsonPath("$.page").value(1))
                .andExpect(jsonPath("$.size").value(2))
                .andExpect(jsonPath("$.total").value(5))
                .andExpect(jsonPath("$.totalPages").value(3));
    }

    @Test
    void liste_tailleDePageLimitee() throws Exception {
        mvc.perform(get("/api/rooms").param("size", "1000").with(etudiant()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.size").value(RoomController.MAX_PAGE_SIZE));
    }

    @Test
    void detail_200() throws Exception {
        Room room = save("B-204", 12, Equipment.VISIO);

        mvc.perform(get("/api/rooms/{id}", room.getId()).with(etudiant()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value("B-204"))
                .andExpect(jsonPath("$.name").value("Salle B-204"))
                .andExpect(jsonPath("$.floor").value(1))
                .andExpect(jsonPath("$.equipment[0]").value("VISIO"))
                .andExpect(jsonPath("$.active").value(true));
    }

    @Test
    void detail_salleInconnue_404() throws Exception {
        mvc.perform(get("/api/rooms/{id}", 999_999).with(etudiant()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value(RoomController.NOT_FOUND));
    }

    @Test
    void detail_salleDesactivee_404() throws Exception {
        Room room = save("C-011", 24);
        room.deactivate();
        rooms.save(room);

        mvc.perform(get("/api/rooms/{id}", room.getId()).with(etudiant()))
                .andExpect(status().isNotFound());
    }

    @Test
    void recherche_parBatimentEtType() throws Exception {
        save("A-101", 40);
        save("A-204", RoomType.LABO, 30);
        save("B-204", RoomType.LABO, 28);

        mvc.perform(get("/api/rooms").param("building", "a").param("type", "LABO").with(etudiant()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].code").value("A-204"));
    }

    @Test
    void recherche_capaciteMinimale() throws Exception {
        save("A-101", 40);
        save("A-102", 36);
        save("B-204", 12);

        mvc.perform(get("/api/rooms").param("minCapacity", "36").with(etudiant()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(2))
                .andExpect(jsonPath("$.items[0].code").value("A-101"))
                .andExpect(jsonPath("$.items[1].code").value("A-102"));
    }

    @Test
    void recherche_tousLesEquipementsDemandes() throws Exception {
        save("A-101", 40, Equipment.PROJECTEUR, Equipment.TABLEAU_BLANC);
        save("A-204", 30, Equipment.PROJECTEUR, Equipment.ORDINATEURS);
        save("B-102", 32, Equipment.TABLEAU_BLANC);

        mvc.perform(get("/api/rooms").param("equipment", "PROJECTEUR", "TABLEAU_BLANC").with(etudiant()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].code").value("A-101"));
    }

    @Test
    void recherche_sansProbleme() throws Exception {
        save("A-101", 40);
        Room withProblem = save("A-102", 36);
        withProblem.incidentOpened();
        rooms.save(withProblem);

        mvc.perform(get("/api/rooms").param("withoutProblems", "true").with(etudiant()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].code").value("A-101"));
    }

    @Test
    void recherche_salleDesactiveeExclue() throws Exception {
        Room inactive = save("A-204", RoomType.LABO, 30);
        inactive.deactivate();
        rooms.save(inactive);

        mvc.perform(get("/api/rooms").param("type", "LABO").with(etudiant()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(0));
    }

    @Test
    void recherche_typeInconnu_400() throws Exception {
        mvc.perform(get("/api/rooms").param("type", "PISCINE").with(etudiant()))
                .andExpect(status().isBadRequest());
    }
}
