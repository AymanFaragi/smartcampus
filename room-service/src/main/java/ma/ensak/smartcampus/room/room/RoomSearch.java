package ma.ensak.smartcampus.room.room;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

import org.springframework.data.jpa.domain.Specification;

import jakarta.persistence.criteria.Predicate;

/**
 * Critères de recherche (tous facultatifs) : texte dans le code ou le nom, bâtiment, type, capacité
 * minimale, équipements (la salle doit tous les avoir) et salles sans problème signalé.
 */
public record RoomSearch(String q, String building, RoomType type, Integer minCapacity, Set<Equipment> equipment,
                         Boolean withoutProblems) {

    /** Les salles actives qui répondent à tous les critères renseignés. */
    public Specification<Room> toSpecification() {
        return toSpecification(true);
    }

    /** {@code active} vaut {@code null} pour les salles actives et désactivées (administration). */
    public Specification<Room> toSpecification(Boolean active) {
        return (room, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (active != null) {
                predicates.add(cb.equal(room.get("active"), active));
            }
            if (q != null && !q.isBlank()) {
                String pattern = "%" + q.trim().toLowerCase(Locale.ROOT)
                        .replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
                predicates.add(cb.or(cb.like(cb.lower(room.get("code")), pattern, '\\'),
                        cb.like(cb.lower(room.get("name")), pattern, '\\')));
            }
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
