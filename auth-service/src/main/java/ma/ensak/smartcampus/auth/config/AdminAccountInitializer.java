package ma.ensak.smartcampus.auth.config;

import java.util.Locale;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.InitializingBean;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import ma.ensak.smartcampus.auth.service.PasswordPolicy;
import ma.ensak.smartcampus.auth.entity.Role;
import ma.ensak.smartcampus.auth.entity.User;
import ma.ensak.smartcampus.auth.repository.UserRepository;

@Component
public class AdminAccountInitializer implements InitializingBean {

    private static final Logger log = LoggerFactory.getLogger(AdminAccountInitializer.class);

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final String adminEmail;
    private final String adminPassword;

    public AdminAccountInitializer(UserRepository users, PasswordEncoder passwordEncoder,
                                   @Value("${smartcampus.admin.email:}") String adminEmail,
                                   @Value("${smartcampus.admin.password:}") String adminPassword) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
    }

    @Override
    public void afterPropertiesSet() {
        if (users.count() > 0) {
            return;
        }
        if (!StringUtils.hasText(adminEmail) || !StringUtils.hasText(adminPassword)) {
            log.warn("Aucun compte : définir ADMIN_EMAIL et ADMIN_PASSWORD pour créer le premier administrateur");
            return;
        }
        String email = adminEmail.trim().toLowerCase(Locale.ROOT);
        if (!email.endsWith(PasswordPolicy.DOMAIN)) {
            throw new IllegalStateException("ADMIN_EMAIL doit se terminer par " + PasswordPolicy.DOMAIN);
        }
        if (!PasswordPolicy.isStrong(adminPassword)) {
            throw new IllegalStateException("ADMIN_PASSWORD : " + PasswordPolicy.RULE);
        }
        users.save(new User(email, passwordEncoder.encode(adminPassword), Role.ADMIN, true));
        log.info("Premier administrateur créé : {}", email);
    }
}
