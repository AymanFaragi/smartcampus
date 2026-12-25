package ma.ensak.smartcampus.auth.controller;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import ma.ensak.smartcampus.auth.dto.SecurityEventPage;
import ma.ensak.smartcampus.auth.entity.SecurityEventType;
import ma.ensak.smartcampus.auth.repository.SecurityEventRepository;
import ma.ensak.smartcampus.auth.service.AccountAdmin;

@RestController
@RequestMapping("/api/auth/security-events")
@PreAuthorize(AccountAdmin.ACTIVE_ADMIN)
public class SecurityEventController {

    static final int MAX_PAGE_SIZE = 100;
    private static final Sort NEWEST_FIRST = Sort.by(Sort.Direction.DESC, "occurredAt", "id");

    private final SecurityEventRepository securityEvents;

    public SecurityEventController(SecurityEventRepository securityEvents) {
        this.securityEvents = securityEvents;
    }

    @GetMapping
    public SecurityEventPage list(@RequestParam(defaultValue = "") String email,
                                  @RequestParam(required = false) SecurityEventType type,
                                  @RequestParam(defaultValue = "0") int page,
                                  @RequestParam(defaultValue = "20") int size) {
        int pageSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        PageRequest request = PageRequest.of(Math.max(page, 0), pageSize, NEWEST_FIRST);
        String search = email.trim();
        return SecurityEventPage.of(type == null
                ? securityEvents.findByEmailContainingIgnoreCase(search, request)
                : securityEvents.findByTypeAndEmailContainingIgnoreCase(type, search, request));
    }
}
