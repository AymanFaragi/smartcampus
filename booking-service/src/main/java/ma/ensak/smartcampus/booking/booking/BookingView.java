package ma.ensak.smartcampus.booking.booking;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

public record BookingView(Long id, Long roomId, String roomCode, LocalDate date, LocalTime start, LocalTime end,
                          int attendees, String purpose, BookingStatus status,
                          CancellationReason cancellationReason, LocalDateTime createdAt) {

    public static BookingView of(Booking booking) {
        return new BookingView(booking.getId(), booking.getRoomId(), booking.getRoomCode(), booking.getDate(),
                booking.getStart(), booking.getEnd(), booking.getAttendees(), booking.getPurpose(),
                booking.getStatus(), booking.getCancellationReason(), booking.getCreatedAt());
    }
}
