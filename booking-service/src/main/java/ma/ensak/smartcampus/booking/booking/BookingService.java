package ma.ensak.smartcampus.booking.booking;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import ma.ensak.smartcampus.booking.lock.RoomDayLockRepository;
import ma.ensak.smartcampus.booking.lock.UserLock;
import ma.ensak.smartcampus.booking.room.RoomClient;
import ma.ensak.smartcampus.booking.room.RoomInfo;
import ma.ensak.smartcampus.common.security.CurrentUser;

@Service
public class BookingService {

    static final String STUDENT_ROLE = "ETUDIANT";

    private final BookingRepository bookings;
    private final RoomDayLockRepository locks;
    private final UserLock userLock;
    private final RoomClient rooms;
    private final TransactionTemplate transaction;
    private final Clock clock;

    public BookingService(BookingRepository bookings, RoomDayLockRepository locks, UserLock userLock,
                          RoomClient rooms, TransactionTemplate transaction, Clock clock) {
        this.bookings = bookings;
        this.locks = locks;
        this.userLock = userLock;
        this.rooms = rooms;
        this.transaction = transaction;
        this.clock = clock;
    }

    public Booking book(CurrentUser user, BookingRequest request, String authorization) {
        LocalDateTime now = LocalDateTime.now(clock);
        BookingRules.checkSlot(request.date(), request.start(), request.end(), now);

        RoomInfo room = rooms.findRoom(request.roomId(), authorization)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Salle introuvable"));
        if (!room.active()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Salle désactivée");
        }
        BookingRules.checkCapacity(request.attendees(), room.capacity());

        return transaction.execute(status -> {
            if (STUDENT_ROLE.equals(user.role())) {
                // Verrou par étudiant : le quota reste juste même s'il réserve deux salles en même temps.
                userLock.lock(user.id());
                BookingRules.checkStudentQuota(
                        bookings.countUpcomingByUser(user.id(), now.toLocalDate(), now.toLocalTime()));
            }

            // Verrou par salle et par jour : deux réservations simultanées passent l'une après l'autre.
            locks.createIfAbsent(room.id(), request.date());
            locks.lock(room.id(), request.date());

            boolean taken = bookings.findByRoomIdAndDateAndStatus(room.id(), request.date(), BookingStatus.CONFIRMED)
                    .stream()
                    .anyMatch(existing -> existing.overlaps(request.start(), request.end()));
            if (taken) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Créneau indisponible");
            }
            return bookings.save(new Booking(room.id(), room.code(), user.id(), user.email(), request.date(),
                    request.start(), request.end(), request.attendees(), request.purpose().trim(), now));
        });
    }

    public List<Booking> myBookings(CurrentUser user) {
        return bookings.findVisibleToUser(user.id());
    }

    public List<Booking> allBookings() {
        return bookings.findAllByOrderByDateDescStartDesc();
    }

    public List<Booking> occupancy(LocalDate date) {
        return bookings.findByDateAndStatusOrderByRoomIdAscStartAsc(date, BookingStatus.CONFIRMED);
    }

    @Transactional
    public Booking cancel(CurrentUser user, Long bookingId) {
        // 404 aussi pour la réservation d'un autre, pour ne pas révéler qu'elle existe.
        Booking booking = bookings.findById(bookingId)
                .filter(b -> b.getUserId().equals(user.id()) || user.isAdmin())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Réservation introuvable"));
        if (booking.getStatus() == BookingStatus.CANCELLED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Réservation déjà annulée");
        }
        LocalDateTime now = LocalDateTime.now(clock);
        if (!booking.isUpcoming(now)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La réservation a déjà commencé");
        }
        boolean own = booking.getUserId().equals(user.id());
        booking.cancel(own ? CancellationReason.USER : CancellationReason.ADMIN, now);
        return booking;
    }

    /** Annule les réservations à venir d'une salle désactivée et renvoie leur nombre. */
    @Transactional
    public int cancelUpcomingOfRoom(Long roomId) {
        LocalDateTime now = LocalDateTime.now(clock);
        List<Booking> upcoming = bookings.findByRoomIdAndStatusAndDateGreaterThanEqual(
                        roomId, BookingStatus.CONFIRMED, now.toLocalDate())
                .stream()
                .filter(booking -> booking.isUpcoming(now))
                .toList();
        upcoming.forEach(booking -> booking.cancel(CancellationReason.ROOM_DEACTIVATED, now));
        return upcoming.size();
    }
}
