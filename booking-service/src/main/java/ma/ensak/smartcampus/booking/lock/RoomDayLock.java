package ma.ensak.smartcampus.booking.lock;

import java.io.Serializable;
import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

@Entity
@Table(name = "room_day_lock")
@IdClass(RoomDayLock.Key.class)
public class RoomDayLock {

    @Id
    @Column(name = "room_id")
    private Long roomId;

    @Id
    @Column(name = "lock_day")
    private LocalDate day;

    protected RoomDayLock() {
    }

    public RoomDayLock(Long roomId, LocalDate day) {
        this.roomId = roomId;
        this.day = day;
    }

    public Long getRoomId() {
        return roomId;
    }

    public LocalDate getDay() {
        return day;
    }

    public record Key(Long roomId, LocalDate day) implements Serializable {

        public Key() {
            this(null, null);
        }
    }
}
