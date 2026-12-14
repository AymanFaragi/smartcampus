package ma.ensak.smartcampus.room.dto;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

import org.springframework.data.jpa.domain.Specification;

import jakarta.persistence.criteria.Predicate;

import ma.ensak.smartcampus.room.entity.Equipment;
import ma.ensak.smartcampus.room.entity.Room;
import ma.ensak.smartcampus.room.entity.RoomType;

public record RoomSearch(String q, String building, RoomType type, Integer minCapacity, Set<Equipment> equipment,
                         Boolean withoutProblems) {

    private static final char ESCAPE = '\\';

    public Specification<Room> toSpecification() {
        return toSpecification(true);
    }

    public Specification<Room> toSpecification(Boolean active) {
        return (room, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (active != null) {
                predicates.add(cb.equal(room.get("active"), active));
            }
            if (q != null && !q.isBlank()) {
                String pattern = containsPattern(q);
                predicates.add(cb.or(
                        cb.like(cb.lower(room.get("code")), pattern, ESCAPE),
                        cb.like(cb.lower(room.get("name")), pattern, ESCAPE)));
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

    private static String containsPattern(String text) {
        String escaped = text.trim().toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
        return "%" + escaped + "%";
    }
}
