package ma.ensak.smartcampus.auth.user;

public record UserView(Long id, String email, Role role) {

    public static UserView of(User user) {
        return new UserView(user.getId(), user.getEmail(), user.getRole());
    }
}
