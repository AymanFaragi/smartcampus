package ma.ensak.smartcampus.incident.incident;

import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface IncidentRepository extends JpaRepository<Incident, Long> {

    List<Incident> findByReporterIdOrderByCreatedAtDesc(Long reporterId);

    List<Incident> findByRoomIdAndStatusInOrderByCreatedAtDesc(Long roomId, Collection<IncidentStatus> statuses);

    List<Incident> findAllByOrderByCreatedAtDesc();

    List<Incident> findByStatusInOrderByCreatedAtDesc(Collection<IncidentStatus> statuses);

    boolean existsByReporterIdAndRoomIdAndCategoryAndStatusIn(Long reporterId, Long roomId, IncidentCategory category,
                                                              Collection<IncidentStatus> statuses);
}
