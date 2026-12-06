package ma.ensak.smartcampus.booking.booking;

import static ma.ensak.smartcampus.booking.booking.TestSupport.NOW;
import static ma.ensak.smartcampus.booking.booking.TestSupport.admin;
import static ma.ensak.smartcampus.booking.booking.TestSupport.email;
import static ma.ensak.smartcampus.booking.booking.TestSupport.student;
import static ma.ensak.smartcampus.booking.booking.TestSupport.teacher;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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
class MyBookingsTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private BookingRepository bookings;

    @BeforeEach
    void setUp() {
        bookings.deleteAll();
    }

    @Test
    void mesReservations_seulementLesMiennes_plusRecentesDabord() throws Exception {
        save(21, "2026-12-08", "10:00", "11:00");
        save(21, "2026-12-10", "14:00", "15:00");
        save(22, "2026-12-09", "10:00", "11:00");

        mvc.perform(get("/api/bookings/me").header("Authorization", "Bearer " + student(21)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].date").value("2026-12-10"))
                .andExpect(jsonPath("$[1].date").value("2026-12-08"));
    }

    @Test
    void reservationAnnuleeParMoi_disparaitDeMesReservations() throws Exception {
        Booking mine = save(21, "2026-12-08", "10:00", "11:00");
        save(21, "2026-12-09", "10:00", "11:00");
        cancel(mine, student(21)).andExpect(status().isOk());

        mvc.perform(get("/api/bookings/me").header("Authorization", "Bearer " + student(21)))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].date").value("2026-12-09"));
    }

    @Test
    void reservationAnnuleeParAdmin_resteVisibleAvecLeMotif() throws Exception {
        Booking mine = save(21, "2026-12-08", "10:00", "11:00");
        cancel(mine, admin(1)).andExpect(status().isOk());

        mvc.perform(get("/api/bookings/me").header("Authorization", "Bearer " + student(21)))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].status").value("CANCELLED"))
                .andExpect(jsonPath("$[0].cancellationReason").value("ADMIN"));
    }

    @Test
    void toutesLesReservations_admin_200() throws Exception {
        save(21, "2026-12-08", "10:00", "11:00");
        save(22, "2026-12-09", "10:00", "11:00");

        mvc.perform(get("/api/bookings").header("Authorization", "Bearer " + admin(1)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].userEmail").value(email(22)));
    }

    @Test
    void toutesLesReservations_nonAdmin_403() throws Exception {
        mvc.perform(get("/api/bookings").header("Authorization", "Bearer " + teacher(22)))
                .andExpect(status().isForbidden());
    }

    @Test
    void annulerSaReservation_200_motifUser() throws Exception {
        Booking booking = save(21, "2026-12-08", "10:00", "11:00");

        cancel(booking, student(21))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"))
                .andExpect(jsonPath("$.cancellationReason").value("USER"));

        Booking saved = bookings.findById(booking.getId()).orElseThrow();
        assertThat(saved.getStatus()).isEqualTo(BookingStatus.CANCELLED);
        assertThat(saved.getCancelledAt()).isEqualTo(NOW);
    }

    @Test
    void annulerLaReservationDunAutre_404() throws Exception {
        Booking booking = save(21, "2026-12-08", "10:00", "11:00");

        cancel(booking, student(23)).andExpect(status().isNotFound());
        assertThat(bookings.findById(booking.getId()).orElseThrow().getStatus())
                .isEqualTo(BookingStatus.CONFIRMED);
    }

    @Test
    void adminAnnuleLaReservationDunAutre_motifAdmin() throws Exception {
        Booking booking = save(21, "2026-12-08", "10:00", "11:00");

        cancel(booking, admin(1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cancellationReason").value("ADMIN"));
    }

    @Test
    void dejaAnnulee_409() throws Exception {
        Booking booking = save(21, "2026-12-08", "10:00", "11:00");
        cancel(booking, student(21)).andExpect(status().isOk());

        cancel(booking, student(21))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("Réservation déjà annulée"));
    }

    @Test
    void dejaCommencee_409() throws Exception {
        // Il est 9 h : la réservation de 8 h 30 a commencé.
        Booking booking = save(21, "2026-12-07", "08:30", "10:00");

        cancel(booking, student(21))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("La réservation a déjà commencé"));
    }

    @Test
    void reservationInconnue_404() throws Exception {
        mvc.perform(post("/api/bookings/999999/cancel").header("Authorization", "Bearer " + student(21)))
                .andExpect(status().isNotFound());
    }

    private Booking save(long userId, String date, String start, String end) {
        return bookings.save(new Booking(101L, "B-204", userId, email(userId), LocalDate.parse(date),
                LocalTime.parse(start), LocalTime.parse(end), 5, "Projet DevOps", NOW.minusDays(1)));
    }

    private org.springframework.test.web.servlet.ResultActions cancel(Booking booking, String token)
            throws Exception {
        return mvc.perform(post("/api/bookings/{id}/cancel", booking.getId())
                .header("Authorization", "Bearer " + token));
    }
}
