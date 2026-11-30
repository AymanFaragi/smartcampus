package ma.ensak.smartcampus.auth.login;

import ma.ensak.smartcampus.auth.user.User;

public record LoginOutcome(LoginResult result, User user) {

    static LoginOutcome failure(LoginResult result) {
        return new LoginOutcome(result, null);
    }
}
