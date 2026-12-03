package ma.ensak.smartcampus.room.room;

import java.util.List;

public record RoomView(Long id, String code, String name, String building, int floor, int capacity, RoomType type,
                       List<Equipment> equipment, boolean active, int openIncidents) {

    public static RoomView of(Room room) {
        List<Equipment> equipment = room.getEquipment().stream().sorted().toList();
        return new RoomView(room.getId(), room.getCode(), room.getName(), room.getBuilding(), room.getFloor(),
                room.getCapacity(), room.getType(), equipment, room.isActive(), room.getOpenIncidents());
    }
}
