package ma.ensak.smartcampus.auth.login;

import ma.ensak.smartcampus.auth.user.UserView;

public record LoginResponse(String token, long expiresIn, UserView user) {
}
