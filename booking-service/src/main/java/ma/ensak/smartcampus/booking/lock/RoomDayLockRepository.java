package ma.ensak.smartcampus.booking.lock;

import java.time.LocalDate;
import java.util.Optional;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RoomDayLockRepository extends JpaRepository<RoomDayLock, RoomDayLock.Key> {

    @Modifying
    @Query(value = "insert into room_day_lock (room_id, lock_day) values (:roomId, :day) on conflict do nothing",
            nativeQuery = true)
    void createIfAbsent(@Param("roomId") Long roomId, @Param("day") LocalDate day);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select l from RoomDayLock l where l.roomId = :roomId and l.day = :day")
    Optional<RoomDayLock> lock(@Param("roomId") Long roomId, @Param("day") LocalDate day);
}
