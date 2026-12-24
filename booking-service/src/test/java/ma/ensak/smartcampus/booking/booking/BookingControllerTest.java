package ma.ensak.smartcampus.booking.booking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.startsWith;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import static ma.ensak.smartcampus.booking.booking.TestSupport.student;
import static ma.ensak.smartcampus.booking.booking.TestSupport.teacher;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import ma.ensak.smartcampus.booking.room.RoomClient;
import ma.ensak.smartcampus.booking.room.RoomInfo;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestSupport.FixedClock.class)
class BookingControllerTest {

    private static final long ROOM = 101L;

    @Autowired
    private MockMvc mvc;

    @Autowired
    private BookingRepository bookings;

    @MockitoBean
    private RoomClient rooms;

    @BeforeEach
    void setUp() {
        bookings.deleteAll();
        when(rooms.findRoom(eq(ROOM), any())).thenReturn(Optional.of(new RoomInfo(ROOM, "B-204", 30, true)));
        when(rooms.findRoom(eq(102L), any())).thenReturn(Optional.of(new RoomInfo(102L, "B-205", 30, false)));
        when(rooms.findRoom(eq(103L), any())).thenReturn(Optional.of(new RoomInfo(103L, "B-206", 30, true)));
        when(rooms.findRoom(eq(999L), any())).thenReturn(Optional.empty());
    }

    @Test
    void reservationValide_201() throws Exception {
        book(student(21), ROOM, "2026-12-08", "10:00", "12:00", 20)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.roomCode").value("B-204"))
                .andExpect(jsonPath("$.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.start").value(startsWith("10:00")));

        assertThat(bookings.findAll()).singleElement()
                .satisfies(b -> assertThat(b.getUserEmail()).isEqualTo("user21@usms.ac.ma"));
    }

    @Test
    void creneauQuiChevauche_409() throws Exception {
        book(student(21), ROOM, "2026-12-08", "10:00", "12:00", 5).andExpect(status().isCreated());

        book(teacher(22), ROOM, "2026-12-08", "11:30", "13:00", 5)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("Créneau indisponible"));
    }

    @Test
    void creneauxQuiSeSuivent_acceptes() throws Exception {
        book(student(21), ROOM, "2026-12-08", "10:00", "12:00", 5).andExpect(status().isCreated());
        book(teacher(22), ROOM, "2026-12-08", "12:00", "13:00", 5).andExpect(status().isCreated());
    }

    @Test
    void reservationAnnulee_libereLeCreneau() throws Exception {
        book(student(21), ROOM, "2026-12-08", "10:00", "12:00", 5).andExpect(status().isCreated());
        Booking first = bookings.findAll().get(0);
        first.cancel(CancellationReason.USER, LocalDateTime.now());
        bookings.save(first);

        book(teacher(22), ROOM, "2026-12-08", "10:00", "12:00", 5).andExpect(status().isCreated());
    }

    @Test
    void etudiant_quatriemeReservation_409() throws Exception {
        String token = student(21);
        book(token, ROOM, "2026-12-08", "10:00", "11:00", 5).andExpect(status().isCreated());
        book(token, ROOM, "2026-12-09", "10:00", "11:00", 5).andExpect(status().isCreated());
        book(token, ROOM, "2026-12-10", "10:00", "11:00", 5).andExpect(status().isCreated());

        book(token, ROOM, "2026-12-11", "10:00", "11:00", 5).andExpect(status().isConflict());
    }

    @Test
    void enseignant_pasDeQuota() throws Exception {
        String token = teacher(22);
        for (int day = 8; day <= 11; day++) {
            book(token, ROOM, "2026-12-%02d".formatted(day), "10:00", "11:00", 5).andExpect(status().isCreated());
        }
    }

    @Test
    void capaciteDepassee_400() throws Exception {
        book(student(21), ROOM, "2026-12-08", "10:00", "12:00", 31).andExpect(status().isBadRequest());
    }

    @Test
    void salleInconnue_404() throws Exception {
        book(student(21), 999L, "2026-12-08", "10:00", "12:00", 5).andExpect(status().isNotFound());
    }

    @Test
    void salleDesactivee_409() throws Exception {
        book(student(21), 102L, "2026-12-08", "10:00", "12:00", 5)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("Salle désactivée"));
    }

    @Test
    void champManquant_400() throws Exception {
        mvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + student(21))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"roomId\": 101, \"date\": \"2026-12-08\", \"start\": \"10:00\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void sansJeton_401() throws Exception {
        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void deuxReservationsSimultanees_uneSeuleAcceptee() throws Exception {
        CountDownLatch start = new CountDownLatch(1);
        Callable<Integer> attempt = () -> {
            start.await();
            return book(teacher(22), ROOM, "2026-12-08", "10:00", "12:00", 5)
                    .andReturn().getResponse().getStatus();
        };
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            Future<Integer> first = pool.submit(attempt);
            Future<Integer> second = pool.submit(attempt);
            start.countDown();

            assertThat(new int[] {first.get(), second.get()}).containsExactlyInAnyOrder(201, 409);
            assertThat(bookings.findAll()).hasSize(1);
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void etudiant_deuxSallesEnMemeTemps_quotaRespecte() throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            for (int round = 0; round < 20; round++) {
                bookings.deleteAll();
                String token = student(21);
                book(token, ROOM, "2026-12-08", "10:00", "11:00", 5).andExpect(status().isCreated());
                book(token, ROOM, "2026-12-09", "10:00", "11:00", 5).andExpect(status().isCreated());

                CountDownLatch start = new CountDownLatch(1);
                Future<Integer> first = pool.submit(() -> bookAfter(start, token, ROOM));
                Future<Integer> second = pool.submit(() -> bookAfter(start, token, 103L));
                start.countDown();

                assertThat(new int[] {first.get(), second.get()}).containsExactlyInAnyOrder(201, 409);
                assertThat(bookings.findAll()).hasSize(3);
            }
        } finally {
            pool.shutdownNow();
        }
    }

    private int bookAfter(CountDownLatch start, String token, long roomId) throws Exception {
        start.await();
        return book(token, roomId, "2026-12-10", "10:00", "11:00", 5).andReturn().getResponse().getStatus();
    }

    private org.springframework.test.web.servlet.ResultActions book(String token, long roomId, String date,
                                                                   String start, String end, int attendees)
            throws Exception {
        String body = """
                {"roomId": %d, "date": "%s", "start": "%s", "end": "%s", "attendees": %d, "purpose": "Projet DevOps"}
                """.formatted(roomId, date, start, end, attendees);
        return mvc.perform(post("/api/bookings")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }
}
