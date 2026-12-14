package ma.ensak.smartcampus.room.controller;

import java.net.URI;

import jakarta.validation.Valid;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import ma.ensak.smartcampus.common.security.CurrentUser;
import ma.ensak.smartcampus.room.dto.RoomPage;
import ma.ensak.smartcampus.room.dto.RoomRequest;
import ma.ensak.smartcampus.room.dto.RoomSearch;
import ma.ensak.smartcampus.room.dto.RoomStatusRequest;
import ma.ensak.smartcampus.room.dto.RoomView;
import ma.ensak.smartcampus.room.entity.Room;
import ma.ensak.smartcampus.room.repository.RoomRepository;
import ma.ensak.smartcampus.room.service.RoomAdmin;

@RestController
@RequestMapping("/api/rooms")
public class RoomController {

    public static final String NOT_FOUND = "Salle introuvable";
    static final int MAX_PAGE_SIZE = 100;
    private static final String ADMIN = "hasRole('ADMIN')";

    private final RoomRepository rooms;
    private final RoomAdmin admin;

    public RoomController(RoomRepository rooms, RoomAdmin admin) {
        this.rooms = rooms;
        this.admin = admin;
    }

    @GetMapping
    public RoomPage list(RoomSearch search, @RequestParam(defaultValue = "0") int page,
                         @RequestParam(defaultValue = "20") int size) {
        return RoomPage.of(rooms.findAll(search.toSpecification(), pageRequest(page, size)));
    }

    @GetMapping(params = "includeInactive=true")
    @PreAuthorize(ADMIN)
    public RoomPage listAll(RoomSearch search, @RequestParam(required = false) Boolean active,
                            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return RoomPage.of(rooms.findAll(search.toSpecification(active), pageRequest(page, size)));
    }

    @GetMapping("/{id}")
    public RoomView get(@PathVariable Long id, CurrentUser user) {
        return rooms.findById(id)
                .filter(room -> room.isActive() || user.isAdmin())
                .map(RoomView::of)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, NOT_FOUND));
    }

    @PostMapping
    @PreAuthorize(ADMIN)
    public ResponseEntity<RoomView> create(@Valid @RequestBody RoomRequest request) {
        Room room = admin.create(request);
        return ResponseEntity.created(URI.create("/api/rooms/" + room.getId())).body(RoomView.of(room));
    }

    @PutMapping("/{id}")
    @PreAuthorize(ADMIN)
    public RoomView update(@PathVariable Long id, @Valid @RequestBody RoomRequest request) {
        return RoomView.of(admin.update(id, request));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize(ADMIN)
    public RoomView setStatus(@PathVariable Long id, @Valid @RequestBody RoomStatusRequest request) {
        return RoomView.of(admin.setActive(id, request.active()));
    }

    private static PageRequest pageRequest(int page, int size) {
        int pageSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        return PageRequest.of(Math.max(page, 0), pageSize, Sort.by("code"));
    }
}
