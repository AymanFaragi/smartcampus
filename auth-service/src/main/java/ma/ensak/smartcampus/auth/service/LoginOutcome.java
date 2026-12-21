package ma.ensak.smartcampus.auth.service;

import ma.ensak.smartcampus.auth.entity.User;

public record LoginOutcome(LoginResult result, User user) {

    static LoginOutcome failure(LoginResult result) {
        return new LoginOutcome(result, null);
    }
}
