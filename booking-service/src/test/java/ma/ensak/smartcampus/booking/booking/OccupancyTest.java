package ma.ensak.smartcampus.booking.booking;

import static ma.ensak.smartcampus.booking.booking.TestSupport.NOW;
import static ma.ensak.smartcampus.booking.booking.TestSupport.email;
import static ma.ensak.smartcampus.booking.booking.TestSupport.student;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.LocalTime;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestSupport.FixedClock.class)
class OccupancyTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private BookingRepository bookings;

    @BeforeEach
    void setUp() {
        bookings.deleteAll();
    }

    @Test
    void creneauxOccupesDuJour_parSalleEtHeure() throws Exception {
        save(102L, "B-205", 21, "2026-12-08", "14:00", "15:00");
        save(101L, "B-204", 22, "2026-12-08", "10:00", "12:00");
        save(101L, "B-204", 23, "2026-12-08", "08:00", "09:00");

        mvc.perform(get("/api/bookings/occupancy").param("date", "2026-12-08")
                        .header("Authorization", "Bearer " + student(21)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(3)))
                .andExpect(jsonPath("$[0].roomId").value(101))
                .andExpect(jsonPath("$[0].start").value("08:00:00"))
                .andExpect(jsonPath("$[1].start").value("10:00:00"))
                .andExpect(jsonPath("$[1].end").value("12:00:00"))
                .andExpect(jsonPath("$[2].roomCode").value("B-205"));
    }

    @Test
    void ignoreLesAnnuleesEtLesAutresJours() throws Exception {
        save(101L, "B-204", 21, "2026-12-08", "10:00", "11:00");
        save(101L, "B-204", 21, "2026-12-09", "10:00", "11:00");
        Booking cancelled = save(101L, "B-204", 22, "2026-12-08", "14:00", "15:00");
        cancelled.cancel(CancellationReason.USER, NOW);
        bookings.save(cancelled);

        mvc.perform(get("/api/bookings/occupancy").param("date", "2026-12-08")
                        .header("Authorization", "Bearer " + student(21)))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].start").value("10:00:00"));
    }

    @Test
    void neRevelePasQuiAReserve() throws Exception {
        save(101L, "B-204", 22, "2026-12-08", "10:00", "11:00");

        mvc.perform(get("/api/bookings/occupancy").param("date", "2026-12-08")
                        .header("Authorization", "Bearer " + student(21)))
                .andExpect(jsonPath("$[0].userEmail").doesNotExist())
                .andExpect(jsonPath("$[0].purpose").doesNotExist())
                .andExpect(jsonPath("$[0].id").doesNotExist());
    }

    @Test
    void dateManquanteOuInvalide_400() throws Exception {
        mvc.perform(get("/api/bookings/occupancy").header("Authorization", "Bearer " + student(21)))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/bookings/occupancy").param("date", "08/12/2026")
                        .header("Authorization", "Bearer " + student(21)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void sansJeton_401() throws Exception {
        mvc.perform(get("/api/bookings/occupancy").param("date", "2026-12-08"))
                .andExpect(status().isUnauthorized());
    }

    private Booking save(long roomId, String roomCode, long userId, String date, String start, String end) {
        return bookings.save(new Booking(roomId, roomCode, userId, email(userId), LocalDate.parse(date),
                LocalTime.parse(start), LocalTime.parse(end), 5, "Projet DevOps", NOW.minusDays(1)));
    }
}
