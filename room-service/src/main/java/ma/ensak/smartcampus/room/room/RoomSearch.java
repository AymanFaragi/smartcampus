package ma.ensak.smartcampus.room.room;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

import org.springframework.data.jpa.domain.Specification;

import jakarta.persistence.criteria.Predicate;

/**
 * Critères de recherche (tous facultatifs) : bâtiment, type, capacité minimale, équipements
 * (la salle doit tous les avoir) et salles sans problème signalé.
 */
public record RoomSearch(String building, RoomType type, Integer minCapacity, Set<Equipment> equipment,
                         Boolean withoutProblems) {

    /** Les salles actives qui répondent à tous les critères renseignés. */
    public Specification<Room> toSpecification() {
        return (room, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.isTrue(room.get("active")));
            if (building != null && !building.isBlank()) {
                predicates.add(cb.equal(cb.upper(room.get("building")), building.trim().toUpperCase()));
            }
            if (type != null) {
                predicates.add(cb.equal(room.get("type"), type));
            }
            if (minCapacity != null) {
                predicates.add(cb.greaterThanOrEqualTo(room.get("capacity"), minCapacity));
            }
            if (equipment != null) {
                for (Equipment item : equipment) {
                    predicates.add(cb.isMember(item, room.<Set<Equipment>>get("equipment")));
                }
            }
            if (Boolean.TRUE.equals(withoutProblems)) {
                predicates.add(cb.equal(room.get("openIncidents"), 0));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }
}
