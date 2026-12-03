package ma.ensak.smartcampus.room.room;

import java.util.EnumSet;
import java.util.Set;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;

@Entity
@Table(name = "rooms")
public class Room {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 20)
    private String code;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(nullable = false, length = 50)
    private String building;

    @Column(nullable = false)
    private int floor;

    @Column(nullable = false)
    private int capacity;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private RoomType type;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "room_equipment", joinColumns = @JoinColumn(name = "room_id"))
    @Enumerated(EnumType.STRING)
    @Column(name = "equipment", length = 20)
    private Set<Equipment> equipment = EnumSet.noneOf(Equipment.class);

    @Column(nullable = false)
    private boolean active = true;

    @Column(nullable = false)
    private int openIncidents;

    protected Room() {
    }

    public Room(String code, String name, String building, int floor, int capacity, RoomType type,
                Set<Equipment> equipment) {
        this.code = code;
        this.name = name;
        this.building = building;
        this.floor = floor;
        this.capacity = capacity;
        this.type = type;
        this.equipment = equipment.isEmpty() ? EnumSet.noneOf(Equipment.class) : EnumSet.copyOf(equipment);
    }

    public Long getId() {
        return id;
    }

    public String getCode() {
        return code;
    }

    public String getName() {
        return name;
    }

    public String getBuilding() {
        return building;
    }

    public int getFloor() {
        return floor;
    }

    public int getCapacity() {
        return capacity;
    }

    public RoomType getType() {
        return type;
    }

    public Set<Equipment> getEquipment() {
        return Set.copyOf(equipment);
    }

    public boolean isActive() {
        return active;
    }

    public int getOpenIncidents() {
        return openIncidents;
    }

    public void update(String code, String name, String building, int floor, int capacity, RoomType type,
                       Set<Equipment> equipment) {
        this.code = code;
        this.name = name;
        this.building = building;
        this.floor = floor;
        this.capacity = capacity;
        this.type = type;
        this.equipment.clear();
        this.equipment.addAll(equipment);
    }

    public void activate() {
        this.active = true;
    }

    public void deactivate() {
        this.active = false;
    }

    public void incidentOpened() {
        this.openIncidents++;
    }

    /** Ne descend jamais sous zéro (un événement de clôture peut arriver sans son ouverture). */
    public void incidentClosed() {
        this.openIncidents = Math.max(0, this.openIncidents - 1);
    }
}
