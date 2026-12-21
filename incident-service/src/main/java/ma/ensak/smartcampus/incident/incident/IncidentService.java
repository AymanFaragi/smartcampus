package ma.ensak.smartcampus.incident.incident;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import ma.ensak.smartcampus.common.events.EventPublisher;
import ma.ensak.smartcampus.common.events.Events;
import ma.ensak.smartcampus.common.events.Events.IncidentClosed;
import ma.ensak.smartcampus.common.events.Events.IncidentOpened;
import ma.ensak.smartcampus.common.security.CurrentUser;
import ma.ensak.smartcampus.incident.room.RoomClient;
import ma.ensak.smartcampus.incident.room.RoomInfo;

@Service
public class IncidentService {

    static final String ROOM_NOT_FOUND = "Salle introuvable";
    static final String ROOM_INACTIVE = "Salle désactivée";
    static final String ALREADY_REPORTED = "Vous avez déjà signalé ce problème pour cette salle";
    static final String NOT_FOUND = "Signalement introuvable";
    static final String ALREADY_CLOSED = "Signalement déjà clos";
    static final String NO_REOPEN = "Un signalement ne peut pas revenir à l'état ouvert";
    static final String REJECT_REASON = "Indiquez la raison du rejet";

    private final IncidentRepository incidents;
    private final RoomClient rooms;
    private final EventPublisher events;
    private final TransactionTemplate transaction;
    private final Clock clock;

    public IncidentService(IncidentRepository incidents, RoomClient rooms, EventPublisher events,
                           TransactionTemplate transaction, Clock clock) {
        this.incidents = incidents;
        this.rooms = rooms;
        this.events = events;
        this.transaction = transaction;
        this.clock = clock;
    }

    public Incident report(CurrentUser user, IncidentRequest request, String authorization) {
        RoomInfo room = rooms.findRoom(request.roomId(), authorization)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, ROOM_NOT_FOUND));
        if (!room.active()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, ROOM_INACTIVE);
        }
        return transaction.execute(status -> {
            if (incidents.existsByReporterIdAndRoomIdAndCategoryAndStatusIn(user.id(), room.id(),
                    request.category(), IncidentStatus.ACTIVE)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, ALREADY_REPORTED);
            }
            Incident incident = incidents.save(new Incident(room.id(), room.code(), user.id(), user.email(),
                    request.category(), request.description(), LocalDateTime.now(clock)));
            events.publish(Events.INCIDENT_OPENED,
                    new IncidentOpened(incident.getId(), incident.getRoomId(), incident.getCategory().name()));
            return incident;
        });
    }

    public List<Incident> mine(CurrentUser user) {
        return incidents.findByReporterIdOrderByCreatedAtDesc(user.id());
    }

    public List<Incident> activeForRoom(Long roomId) {
        return incidents.findByRoomIdAndStatusInOrderByCreatedAtDesc(roomId, IncidentStatus.ACTIVE);
    }

    public List<Incident> all(Collection<IncidentStatus> statuses) {
        return statuses == null || statuses.isEmpty()
                ? incidents.findAllByOrderByCreatedAtDesc()
                : incidents.findByStatusInOrderByCreatedAtDesc(statuses);
    }

    @Transactional
    public Incident update(Long id, IncidentUpdate update) {
        Incident incident = incidents.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, NOT_FOUND));
        if (incident.getStatus().isClosed()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, ALREADY_CLOSED);
        }
        IncidentStatus target = update.status();
        if (target == IncidentStatus.OUVERT && incident.getStatus() != IncidentStatus.OUVERT) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, NO_REOPEN);
        }
        if (target == IncidentStatus.REJETE && update.comment() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, REJECT_REASON);
        }
        if (update.priority() != null) {
            incident.prioritize(update.priority());
        }
        if (update.comment() != null) {
            incident.comment(update.comment());
        }
        if (target == IncidentStatus.EN_COURS) {
            incident.startHandling();
        } else if (target != null && target.isClosed()) {
            incident.close(target, LocalDateTime.now(clock));
            events.publish(Events.INCIDENT_CLOSED,
                    new IncidentClosed(incident.getId(), incident.getRoomId(), target.name()));
        }
        return incident;
    }
}
