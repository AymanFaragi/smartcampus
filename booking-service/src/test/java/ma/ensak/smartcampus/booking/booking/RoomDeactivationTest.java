package ma.ensak.smartcampus.booking.booking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import static ma.ensak.smartcampus.booking.booking.TestSupport.NOW;
import static ma.ensak.smartcampus.booking.booking.TestSupport.email;
import static ma.ensak.smartcampus.booking.booking.TestSupport.student;

import java.time.LocalDateTime;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

import ma.ensak.smartcampus.booking.events.RoomEventsListener;
import ma.ensak.smartcampus.common.events.EventEnvelope;
import ma.ensak.smartcampus.common.events.Events;
import ma.ensak.smartcampus.common.events.Events.RoomDeactivated;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestSupport.FixedClock.class)
class RoomDeactivationTest {

    private static final long ROOM = 101L;
    private static final long OTHER_ROOM = 102L;

    @Autowired
    private MockMvc mvc;

    @Autowired
    private RoomEventsListener listener;

    @Autowired
    private BookingRepository bookings;

    @BeforeEach
    void setUp() {
        bookings.deleteAll();
    }

    @Test
    void reservationsAVenir_annuleesAvecLeMotif() {
        Booking today = save(ROOM, NOW.plusHours(1));
        Booking later = save(ROOM, NOW.plusDays(5));

        listener.onRoomDeactivated(deactivated());

        assertThat(bookings.findAll()).extracting(Booking::getId).containsExactlyInAnyOrder(today.getId(), later.getId());
        assertThat(bookings.findAll()).allSatisfy(b -> {
            assertThat(b.getStatus()).isEqualTo(BookingStatus.CANCELLED);
            assertThat(b.getCancellationReason()).isEqualTo(CancellationReason.ROOM_DEACTIVATED);
            assertThat(b.getCancelledAt()).isEqualTo(NOW);
        });
    }

    @Test
    void passeesCommenceesOuAutreSalle_inchangees() {
        save(ROOM, NOW.minusDays(1));
        save(ROOM, NOW.minusMinutes(30));
        save(ROOM, NOW);
        save(OTHER_ROOM, NOW.plusDays(1));

        listener.onRoomDeactivated(deactivated());

        assertThat(bookings.findAll()).hasSize(4)
                .allSatisfy(b -> assertThat(b.getStatus()).isEqualTo(BookingStatus.CONFIRMED));
    }

    @Test
    void dejaAnnulee_gardeSonMotif() {
        Booking booking = save(ROOM, NOW.plusDays(1));
        booking.cancel(CancellationReason.USER, NOW.minusHours(2));
        bookings.save(booking);

        listener.onRoomDeactivated(deactivated());

        assertThat(bookings.findAll()).singleElement()
                .satisfies(b -> assertThat(b.getCancellationReason()).isEqualTo(CancellationReason.USER));
    }

    @Test
    void evenementRecuDeuxFois_neTouchePasLesNouvellesReservations() {
        EventEnvelope<RoomDeactivated> event = deactivated();
        listener.onRoomDeactivated(event);
        // La salle a été réactivée puis réservée avant la deuxième livraison
        save(ROOM, NOW.plusDays(1));

        listener.onRoomDeactivated(event);

        assertThat(bookings.findAll()).singleElement()
                .satisfies(b -> assertThat(b.getStatus()).isEqualTo(BookingStatus.CONFIRMED));
    }

    @Test
    void motifVisibleDansMesReservations() throws Exception {
        save(ROOM, NOW.plusDays(1));

        listener.onRoomDeactivated(deactivated());

        mvc.perform(get("/api/bookings/me").header("Authorization", "Bearer " + student(21)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].status").value("CANCELLED"))
                .andExpect(jsonPath("$[0].cancellationReason").value("ROOM_DEACTIVATED"));
    }

    private static EventEnvelope<RoomDeactivated> deactivated() {
        return EventEnvelope.of(Events.ROOM_DEACTIVATED, new RoomDeactivated(ROOM, "B-204"));
    }

    private Booking save(long roomId, LocalDateTime start) {
        return bookings.save(new Booking(roomId, "B-" + roomId, 21L, email(21), start.toLocalDate(),
                start.toLocalTime(), start.toLocalTime().plusHours(1), 5, "Projet DevOps", NOW.minusDays(2)));
    }
}
