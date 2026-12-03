package ma.ensak.smartcampus.room.room;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/rooms")
public class RoomController {

    static final String NOT_FOUND = "Salle introuvable";
    static final int MAX_PAGE_SIZE = 100;

    private final RoomRepository rooms;

    public RoomController(RoomRepository rooms) {
        this.rooms = rooms;
    }

    /** Les salles actives qui répondent aux critères, triées par code. */
    @GetMapping
    public RoomPage list(RoomSearch search, @RequestParam(defaultValue = "0") int page,
                         @RequestParam(defaultValue = "20") int size) {
        int pageSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        PageRequest request = PageRequest.of(Math.max(page, 0), pageSize, Sort.by("code"));
        return RoomPage.of(rooms.findAll(search.toSpecification(), request));
    }

    /** Une salle désactivée n'est plus visible : même réponse qu'une salle inconnue. */
    @GetMapping("/{id}")
    public RoomView get(@PathVariable Long id) {
        return rooms.findById(id)
                .filter(Room::isActive)
                .map(RoomView::of)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, NOT_FOUND));
    }
}
