package ma.ensak.smartcampus.auth.dto;

import java.util.List;

import org.springframework.data.domain.Page;

import ma.ensak.smartcampus.auth.entity.SecurityEvent;

public record SecurityEventPage(List<SecurityEventView> items, long total, int page, int size, int totalPages) {

    public static SecurityEventPage of(Page<SecurityEvent> events) {
        return new SecurityEventPage(events.map(SecurityEventView::of).getContent(), events.getTotalElements(),
                events.getNumber(), events.getSize(), events.getTotalPages());
    }
}
