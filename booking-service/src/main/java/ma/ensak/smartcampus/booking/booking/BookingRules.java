package ma.ensak.smartcampus.booking.booking;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public final class BookingRules {

    static final LocalTime OPENING = LocalTime.of(8, 0);
    static final LocalTime CLOSING = LocalTime.of(20, 0);
    static final Duration MIN_DURATION = Duration.ofMinutes(30);
    static final Duration MAX_DURATION = Duration.ofHours(4);
    static final int MAX_DAYS_AHEAD = 30;
    static final int STUDENT_MAX_UPCOMING = 3;

    private BookingRules() {
    }

    public static void checkSlot(LocalDate date, LocalTime start, LocalTime end, LocalDateTime now) {
        if (date.getDayOfWeek() == DayOfWeek.SUNDAY) {
            throw invalid("Les réservations sont possibles du lundi au samedi");
        }
        if (start.isBefore(OPENING) || end.isAfter(CLOSING)) {
            throw invalid("Le créneau doit être compris entre 8 h et 20 h");
        }
        if (!end.isAfter(start)) {
            throw invalid("L'heure de fin doit être après l'heure de début");
        }
        Duration duration = Duration.between(start, end);
        if (duration.compareTo(MIN_DURATION) < 0 || duration.compareTo(MAX_DURATION) > 0) {
            throw invalid("La durée doit être comprise entre 30 minutes et 4 heures");
        }
        if (!date.atTime(start).isAfter(now)) {
            throw invalid("Le créneau est déjà passé");
        }
        if (date.isAfter(now.toLocalDate().plusDays(MAX_DAYS_AHEAD))) {
            throw invalid("Réservation possible au plus 30 jours à l'avance");
        }
    }

    public static void checkCapacity(int attendees, int capacity) {
        if (attendees > capacity) {
            throw invalid("Le nombre de participants dépasse la capacité de la salle (" + capacity + ")");
        }
    }

    public static void checkStudentQuota(long upcoming) {
        if (upcoming >= STUDENT_MAX_UPCOMING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Un étudiant ne peut pas avoir plus de 3 réservations à venir");
        }
    }

    private static ResponseStatusException invalid(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
