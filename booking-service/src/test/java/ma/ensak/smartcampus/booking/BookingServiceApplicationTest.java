package ma.ensak.smartcampus.booking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import ma.ensak.smartcampus.booking.booking.Booking;
import ma.ensak.smartcampus.booking.booking.BookingRepository;
import ma.ensak.smartcampus.booking.booking.BookingStatus;
import ma.ensak.smartcampus.booking.lock.RoomDayLock;
import ma.ensak.smartcampus.booking.lock.RoomDayLockRepository;

@SpringBootTest
@AutoConfigureMockMvc
class BookingServiceApplicationTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private BookingRepository bookings;

    @Autowired
    private RoomDayLockRepository locks;

    @Test
    void schemaFlywayConformeAuxEntites_reservationEnregistree() {
        LocalDate day = LocalDate.of(2026, 12, 7);
        Booking saved = bookings.save(new Booking(12L, "A-101", 7L, "etudiant@usms.ac.ma", day,
                LocalTime.of(10, 0), LocalTime.of(12, 0), 4, "Projet DevOps", LocalDateTime.now()));

        assertThat(bookings.findByUserIdOrderByDateDescStartDesc(7L))
                .singleElement()
                .satisfies(booking -> {
                    assertThat(booking.getId()).isEqualTo(saved.getId());
                    assertThat(booking.getStatus()).isEqualTo(BookingStatus.CONFIRMED);
                    assertThat(booking.getStart()).isEqualTo(LocalTime.of(10, 0));
                    assertThat(booking.getCancellationReason()).isNull();
                });
    }

    @Test
    @Transactional
    void verrouSalleJour_lectureAvecVerrou() {
        LocalDate day = LocalDate.of(2026, 12, 8);
        locks.save(new RoomDayLock(12L, day));

        assertThat(locks.lock(12L, day)).isPresent();
        assertThat(locks.lock(13L, day)).isEmpty();
    }

    @Test
    void apiProtegee_sansJeton_401() throws Exception {
        mvc.perform(get("/api/bookings/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void santeSansJeton_200() throws Exception {
        mvc.perform(get("/actuator/health/liveness")).andExpect(status().isOk());
        mvc.perform(get("/actuator/health/readiness")).andExpect(status().isOk());
    }
}
