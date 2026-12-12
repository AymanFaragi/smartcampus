package ma.ensak.smartcampus.auth.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import ma.ensak.smartcampus.auth.dto.LoginRequest;
import ma.ensak.smartcampus.auth.dto.LoginResponse;
import ma.ensak.smartcampus.auth.dto.UserView;
import ma.ensak.smartcampus.auth.repository.UserRepository;
import ma.ensak.smartcampus.auth.service.LoginOutcome;
import ma.ensak.smartcampus.auth.service.LoginResult;
import ma.ensak.smartcampus.auth.service.LoginService;
import ma.ensak.smartcampus.auth.service.LogoutService;
import ma.ensak.smartcampus.auth.service.TokenService.IssuedToken;
import ma.ensak.smartcampus.auth.service.TokenService;
import ma.ensak.smartcampus.common.security.CurrentUser;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    static final String FORMAT_MESSAGE = "Format d'e-mail invalide (domaine institutionnel requis)";
    static final String LOCKED_MESSAGE = "Compte temporairement verrouillé, réessayez plus tard";
    private static final String BEARER = "Bearer ";

    private final LoginService loginService;
    private final TokenService tokenService;
    private final LogoutService logoutService;
    private final UserRepository users;

    public AuthController(LoginService loginService, TokenService tokenService, LogoutService logoutService,
                          UserRepository users) {
        this.loginService = loginService;
        this.tokenService = tokenService;
        this.logoutService = logoutService;
        this.users = users;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest request, HttpServletRequest http) {
        LoginOutcome outcome = loginService.login(request.email(), request.password(), http.getRemoteAddr());
        if (outcome.result() == LoginResult.SUCCESS) {
            IssuedToken token = tokenService.issue(outcome.user());
            return ResponseEntity.ok(new LoginResponse(token.value(), token.expiresInSeconds(),
                    UserView.of(outcome.user())));
        }
        return failure(outcome.result());
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false)
                                       String authorization) {
        if (authorization != null && authorization.regionMatches(true, 0, BEARER, 0, BEARER.length())) {
            logoutService.logout(authorization.substring(BEARER.length()).trim());
        }
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public UserView me(CurrentUser currentUser) {
        return users.findById(currentUser.id())
                .map(UserView::of)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Utilisateur introuvable"));
    }

    private static ResponseEntity<ProblemDetail> failure(LoginResult result) {
        ProblemDetail problem = switch (result) {
            case INVALID_EMAIL_FORMAT -> ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, FORMAT_MESSAGE);
            case ACCOUNT_LOCKED -> ProblemDetail.forStatusAndDetail(HttpStatus.LOCKED, LOCKED_MESSAGE);
            default -> ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, LoginService.ERROR_MESSAGE);
        };
        return ResponseEntity.status(problem.getStatus()).body(problem);
    }
}
