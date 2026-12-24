package ma.ensak.smartcampus.booking.lock;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Verrou par utilisateur, gardé jusqu'à la fin de la transaction en cours. */
@Component
public class UserLock {

    private final JdbcTemplate jdbc;

    public UserLock(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void lock(Long userId) {
        jdbc.update("insert into user_lock (user_id) values (?) on conflict do nothing", userId);
        jdbc.queryForObject("select user_id from user_lock where user_id = ? for update", Long.class, userId);
    }
}
