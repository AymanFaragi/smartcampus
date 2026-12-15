package ma.ensak.smartcampus.incident.incident;

import java.net.URI;
import java.util.List;

import jakarta.validation.Valid;

import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import ma.ensak.smartcampus.common.security.CurrentUser;

@RestController
@RequestMapping("/api/incidents")
public class IncidentController {

    private static final String ADMIN = "hasRole('ADMIN')";

    private final IncidentService service;

    public IncidentController(IncidentService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<IncidentView> report(@Valid @RequestBody IncidentRequest request, CurrentUser user,
                                               @RequestHeader(HttpHeaders.AUTHORIZATION) String authorization) {
        Incident incident = service.report(user, request, authorization);
        return ResponseEntity.created(URI.create("/api/incidents/" + incident.getId()))
                .body(IncidentView.of(incident, false));
    }

    @GetMapping("/me")
    public List<IncidentView> mine(CurrentUser user) {
        return service.mine(user).stream().map(incident -> IncidentView.of(incident, false)).toList();
    }

    @GetMapping("/rooms/{roomId}")
    public List<IncidentView> activeForRoom(@PathVariable Long roomId, CurrentUser user) {
        return service.activeForRoom(roomId).stream()
                .map(incident -> IncidentView.of(incident, user.isAdmin()))
                .toList();
    }

    @GetMapping
    @PreAuthorize(ADMIN)
    public List<IncidentView> all(@RequestParam(name = "status", required = false) List<IncidentStatus> statuses) {
        return service.all(statuses).stream().map(incident -> IncidentView.of(incident, true)).toList();
    }

    @PatchMapping("/{id}")
    @PreAuthorize(ADMIN)
    public IncidentView update(@PathVariable Long id, @Valid @RequestBody IncidentUpdate update) {
        return IncidentView.of(service.update(id, update), true);
    }
}
