package ma.ensak.smartcampus.auth.repository;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import ma.ensak.smartcampus.auth.entity.RevokedToken;

public interface RevokedTokenRepository extends JpaRepository<RevokedToken, String> {

    List<RevokedToken> findByExpiresAtAfter(LocalDateTime now);

    @Modifying
    @Query("delete from RevokedToken t where t.expiresAt <= :now")
    int deleteExpired(@Param("now") LocalDateTime now);
}
