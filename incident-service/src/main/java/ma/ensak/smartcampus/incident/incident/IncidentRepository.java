package ma.ensak.smartcampus.incident.incident;

import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface IncidentRepository extends JpaRepository<Incident, Long> {

    List<Incident> findByReporterIdOrderByCreatedAtDesc(Long reporterId);

    List<Incident> findByRoomIdAndStatusInOrderByCreatedAtDesc(Long roomId, Collection<IncidentStatus> statuses);
}
