package ma.ensak.smartcampus.common.security;

import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@SpringBootApplication
class TestApplication {

    @RestController
    static class TestController {

        @GetMapping("/test/public")
        String publicEndpoint() {
            return "ok";
        }

        @GetMapping("/test/me")
        CurrentUser me(CurrentUser user) {
            return user;
        }

        @GetMapping("/test/admin")
        @PreAuthorize("hasRole('ADMIN')")
        String adminOnly() {
            return "admin";
        }
    }
}
