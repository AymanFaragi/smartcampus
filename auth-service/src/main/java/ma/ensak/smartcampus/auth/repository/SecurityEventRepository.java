package ma.ensak.smartcampus.auth.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import ma.ensak.smartcampus.auth.entity.SecurityEvent;

public interface SecurityEventRepository extends JpaRepository<SecurityEvent, Long> {

    List<SecurityEvent> findByEmailIgnoreCase(String email);
}
