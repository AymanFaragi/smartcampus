package ma.ensak.smartcampus.auth.repository;

import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import ma.ensak.smartcampus.auth.entity.SecurityEvent;
import ma.ensak.smartcampus.auth.entity.SecurityEventType;

public interface SecurityEventRepository extends JpaRepository<SecurityEvent, Long> {

    List<SecurityEvent> findByEmailIgnoreCase(String email);

    Page<SecurityEvent> findByEmailContainingIgnoreCase(String email, Pageable pageable);

    Page<SecurityEvent> findByTypeAndEmailContainingIgnoreCase(SecurityEventType type, String email,
                                                               Pageable pageable);
}
