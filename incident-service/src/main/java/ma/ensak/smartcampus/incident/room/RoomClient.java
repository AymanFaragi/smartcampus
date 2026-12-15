package ma.ensak.smartcampus.incident.room;

import java.util.Optional;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

/** Lit une salle dans room-service en transmettant le jeton de l'utilisateur. */
@Component
public class RoomClient {

    private final RestClient client;

    public RoomClient(RestClient.Builder builder, @Value("${smartcampus.rooms.url}") String roomsUrl) {
        this.client = builder.baseUrl(roomsUrl).build();
    }

    public Optional<RoomInfo> findRoom(Long roomId, String authorization) {
        try {
            return Optional.ofNullable(client.get()
                    .uri("/api/rooms/{id}", roomId)
                    .header(HttpHeaders.AUTHORIZATION, authorization)
                    .retrieve()
                    .body(RoomInfo.class));
        } catch (HttpClientErrorException.NotFound e) {
            return Optional.empty();
        } catch (RestClientException e) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Service des salles indisponible", e);
        }
    }
}
