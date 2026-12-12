package ma.ensak.smartcampus.auth.service;

public enum LoginResult {
    SUCCESS,
    INVALID_CREDENTIALS,
    INVALID_EMAIL_FORMAT,
    INACTIVE_ACCOUNT,
    ACCOUNT_LOCKED
}
