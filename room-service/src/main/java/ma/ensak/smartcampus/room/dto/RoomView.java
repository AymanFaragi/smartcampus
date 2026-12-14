package ma.ensak.smartcampus.room.dto;

import java.util.List;

import ma.ensak.smartcampus.room.entity.Equipment;
import ma.ensak.smartcampus.room.entity.Room;
import ma.ensak.smartcampus.room.entity.RoomType;

public record RoomView(Long id, String code, String name, String building, int floor, int capacity, RoomType type,
                       List<Equipment> equipment, boolean active, int openIncidents) {

    public static RoomView of(Room room) {
        List<Equipment> equipment = room.getEquipment().stream().sorted().toList();
        return new RoomView(room.getId(), room.getCode(), room.getName(), room.getBuilding(), room.getFloor(),
                room.getCapacity(), room.getType(), equipment, room.isActive(), room.getOpenIncidents());
    }
}
