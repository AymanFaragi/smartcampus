package ma.ensak.smartcampus.booking.booking;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    List<Booking> findByUserIdOrderByDateDescStartDesc(Long userId);

    List<Booking> findAllByOrderByDateDescStartDesc();

    // Les réservations annulées par l'utilisateur lui-même disparaissent de sa liste.
    @Query("""
            select b from Booking b
            where b.userId = :userId
              and not (b.status = ma.ensak.smartcampus.booking.booking.BookingStatus.CANCELLED
                       and b.cancellationReason = ma.ensak.smartcampus.booking.booking.CancellationReason.USER)
            order by b.date desc, b.start desc
            """)
    List<Booking> findVisibleToUser(@Param("userId") Long userId);

    List<Booking> findByRoomIdAndDateAndStatus(Long roomId, LocalDate date, BookingStatus status);

    List<Booking> findByDateAndStatusOrderByRoomIdAscStartAsc(LocalDate date, BookingStatus status);

    List<Booking> findByRoomIdAndStatusAndDateGreaterThanEqual(Long roomId, BookingStatus status, LocalDate date);

    /** Réservations confirmées de l'utilisateur qui commencent après {@code today}/{@code time}. */
    @Query("""
            select count(b) from Booking b
            where b.userId = :userId and b.status = ma.ensak.smartcampus.booking.booking.BookingStatus.CONFIRMED
              and (b.date > :today or (b.date = :today and b.start > :time))
            """)
    long countUpcomingByUser(@Param("userId") Long userId, @Param("today") LocalDate today,
                             @Param("time") LocalTime time);
}
