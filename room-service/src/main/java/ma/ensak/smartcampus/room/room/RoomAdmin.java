package ma.ensak.smartcampus.room.room;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import ma.ensak.smartcampus.common.events.EventPublisher;
import ma.ensak.smartcampus.common.events.Events;

/** Gestion du catalogue : les salles ne sont jamais supprimées, seulement désactivées. */
@Service
public class RoomAdmin {

    static final String CODE_TAKEN = "Ce code existe déjà";

    private final RoomRepository rooms;
    private final EventPublisher events;

    public RoomAdmin(RoomRepository rooms, EventPublisher events) {
        this.rooms = rooms;
        this.events = events;
    }

    @Transactional
    public Room create(RoomRequest request) {
        String code = request.normalizedCode();
        if (rooms.findByCode(code).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, CODE_TAKEN);
        }
        return rooms.save(new Room(code, request.name().trim(), request.normalizedBuilding(), request.floor(),
                request.capacity(), request.type(), request.equipmentOrNone()));
    }

    @Transactional
    public Room update(Long id, RoomRequest request) {
        Room room = find(id);
        String code = request.normalizedCode();
        rooms.findByCode(code)
                .filter(other -> !other.getId().equals(id))
                .ifPresent(other -> {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, CODE_TAKEN);
                });
        room.update(code, request.name().trim(), request.normalizedBuilding(), request.floor(), request.capacity(),
                request.type(), request.equipmentOrNone());
        return room;
    }

    /**
     * Désactiver une salle la retire de la recherche et prévient le service des réservations,
     * qui annule les réservations à venir (l'événement part après la validation de la transaction).
     */
    @Transactional
    public Room setActive(Long id, boolean active) {
        Room room = find(id);
        if (active) {
            room.activate();
        } else if (room.isActive()) {
            room.deactivate();
            events.publish(Events.ROOM_DEACTIVATED, new Events.RoomDeactivated(room.getId(), room.getCode()));
        }
        return room;
    }

    private Room find(Long id) {
        return rooms.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, RoomController.NOT_FOUND));
    }
}
