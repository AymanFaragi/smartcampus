package ma.ensak.smartcampus.room.dto;

import java.util.List;

import org.springframework.data.domain.Page;

import ma.ensak.smartcampus.room.entity.Room;

public record RoomPage(List<RoomView> items, long total, int page, int size, int totalPages) {

    public static RoomPage of(Page<Room> rooms) {
        return new RoomPage(rooms.map(RoomView::of).getContent(), rooms.getTotalElements(), rooms.getNumber(),
                rooms.getSize(), rooms.getTotalPages());
    }
}
