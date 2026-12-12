package ma.ensak.smartcampus.booking.booking;

import java.time.LocalTime;

// Créneau occupé d'une salle, sans l'auteur de la réservation.
public record OccupancyView(Long roomId, String roomCode, LocalTime start, LocalTime end) {

    public static OccupancyView of(Booking booking) {
        return new OccupancyView(booking.getRoomId(), booking.getRoomCode(), booking.getStart(), booking.getEnd());
    }
}
