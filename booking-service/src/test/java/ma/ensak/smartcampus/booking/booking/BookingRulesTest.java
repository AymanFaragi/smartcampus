package ma.ensak.smartcampus.booking.booking;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class BookingRulesTest {

    // Lundi 7 décembre 2026, 9 h
    private static final LocalDateTime NOW = LocalDateTime.of(2026, 12, 7, 9, 0);
    private static final LocalDate TUESDAY = LocalDate.of(2026, 12, 8);

    @Test
    void creneauValide_accepte() {
        assertThatCode(() -> BookingRules.checkSlot(TUESDAY, LocalTime.of(10, 0), LocalTime.of(12, 0), NOW))
                .doesNotThrowAnyException();
    }

    @Test
    void dimanche_refuse() {
        assertRefused(LocalDate.of(2026, 12, 13), LocalTime.of(10, 0), LocalTime.of(11, 0), "lundi au samedi");
    }

    @Test
    void avant8hOuApres20h_refuse() {
        assertRefused(TUESDAY, LocalTime.of(7, 30), LocalTime.of(9, 0), "8 h et 20 h");
        assertRefused(TUESDAY, LocalTime.of(19, 0), LocalTime.of(20, 30), "8 h et 20 h");
    }

    @Test
    void finAvantDebut_refuse() {
        assertRefused(TUESDAY, LocalTime.of(12, 0), LocalTime.of(10, 0), "après l'heure de début");
    }

    @Test
    void dureeHorsLimites_refuse() {
        assertRefused(TUESDAY, LocalTime.of(10, 0), LocalTime.of(10, 15), "30 minutes et 4 heures");
        assertRefused(TUESDAY, LocalTime.of(10, 0), LocalTime.of(14, 30), "30 minutes et 4 heures");
    }

    @Test
    void dureesLimites_acceptees() {
        assertThatCode(() -> BookingRules.checkSlot(TUESDAY, LocalTime.of(10, 0), LocalTime.of(10, 30), NOW))
                .doesNotThrowAnyException();
        assertThatCode(() -> BookingRules.checkSlot(TUESDAY, LocalTime.of(8, 0), LocalTime.of(12, 0), NOW))
                .doesNotThrowAnyException();
    }

    @Test
    void creneauPasse_refuse() {
        assertRefused(NOW.toLocalDate(), LocalTime.of(8, 30), LocalTime.of(10, 0), "déjà passé");
    }

    @Test
    void plusDe30JoursAvance_refuse() {
        assertRefused(LocalDate.of(2027, 1, 7), LocalTime.of(10, 0), LocalTime.of(11, 0), "30 jours");
        assertThatCode(() -> BookingRules.checkSlot(LocalDate.of(2027, 1, 6), LocalTime.of(10, 0),
                LocalTime.of(11, 0), NOW)).doesNotThrowAnyException();
    }

    @Test
    void participantsAuDelaDeLaCapacite_refuse() {
        assertThatCode(() -> BookingRules.checkCapacity(40, 40)).doesNotThrowAnyException();
        assertThatThrownBy(() -> BookingRules.checkCapacity(41, 40))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("capacité");
    }

    @Test
    void quotaEtudiant_troisReservationsMax() {
        assertThatCode(() -> BookingRules.checkStudentQuota(2)).doesNotThrowAnyException();
        assertThatThrownBy(() -> BookingRules.checkStudentQuota(3)).isInstanceOf(ResponseStatusException.class);
    }

    private static void assertRefused(LocalDate date, LocalTime start, LocalTime end, String message) {
        assertThatThrownBy(() -> BookingRules.checkSlot(date, start, end, NOW))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining(message);
    }
}
