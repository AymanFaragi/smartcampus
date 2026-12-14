package ma.ensak.smartcampus.auth.dto;


public record LoginResponse(String token, long expiresIn, UserView user) {
}
