package ma.ensak.smartcampus.room.room;

import java.util.List;

import org.springframework.data.domain.Page;

/** Une page de résultats ; {@code page} commence à 0. */
public record RoomPage(List<RoomView> items, long total, int page, int size, int totalPages) {

    public static RoomPage of(Page<Room> rooms) {
        return new RoomPage(rooms.map(RoomView::of).getContent(), rooms.getTotalElements(), rooms.getNumber(),
                rooms.getSize(), rooms.getTotalPages());
    }
}
