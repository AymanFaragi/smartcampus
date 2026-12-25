package ma.ensak.smartcampus.auth.controller;

import java.net.URI;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;

import jakarta.validation.Valid;

import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import ma.ensak.smartcampus.auth.dto.AccountRequest;
import ma.ensak.smartcampus.auth.dto.AccountStatusRequest;
import ma.ensak.smartcampus.auth.dto.AccountView;
import ma.ensak.smartcampus.auth.entity.User;
import ma.ensak.smartcampus.auth.repository.UserRepository;
import ma.ensak.smartcampus.auth.service.AccountAdmin;
import ma.ensak.smartcampus.common.security.CurrentUser;

@RestController
@RequestMapping("/api/auth/users")
@PreAuthorize(AccountAdmin.ACTIVE_ADMIN)
public class AccountController {

    private final UserRepository users;
    private final AccountAdmin admin;
    private final Clock clock;

    public AccountController(UserRepository users, AccountAdmin admin, Clock clock) {
        this.users = users;
        this.admin = admin;
        this.clock = clock;
    }

    @GetMapping
    public List<AccountView> list() {
        return users.findAll(Sort.by("email")).stream().map(this::view).toList();
    }

    @PostMapping
    public ResponseEntity<AccountView> create(@Valid @RequestBody AccountRequest request) {
        User user = admin.create(request);
        return ResponseEntity.created(URI.create("/api/auth/users/" + user.getId())).body(view(user));
    }

    @PatchMapping("/{id}/status")
    public AccountView setStatus(@PathVariable Long id, @Valid @RequestBody AccountStatusRequest request,
                                 CurrentUser currentUser) {
        return view(admin.setActive(id, request.active(), currentUser.id()));
    }

    @PostMapping("/{id}/unlock")
    public ResponseEntity<Void> unlock(@PathVariable Long id) {
        admin.unlock(id);
        return ResponseEntity.noContent().build();
    }

    private AccountView view(User user) {
        return AccountView.of(user, LocalDateTime.now(clock));
    }
}
