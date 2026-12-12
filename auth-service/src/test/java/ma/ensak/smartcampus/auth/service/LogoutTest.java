package ma.ensak.smartcampus.auth.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.jayway.jsonpath.JsonPath;

import ma.ensak.smartcampus.auth.repository.RevokedTokenRepository;
import ma.ensak.smartcampus.common.events.EventEnvelope;
import ma.ensak.smartcampus.common.events.Events.TokenRevoked;
import ma.ensak.smartcampus.common.events.Events;

@SpringBootTest
@AutoConfigureMockMvc
class LogoutTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JwtDecoder jwtDecoder;

    @Autowired
    private RevokedTokenRepository revokedTokens;

    @MockitoBean
    private RabbitTemplate amqp;

    @BeforeEach
    void reset() {
        clearInvocations(amqp);
    }

    private String login() throws Exception {
        String json = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"etudiant@usms.ac.ma\",\"password\":\"Secret123\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(json, "$.token");
    }

    @Test
    void deconnexion_204_jetonRevoqueEtGatewayPrevenue() throws Exception {
        String token = login();
        String tokenId = jwtDecoder.decode(token).getId();

        mvc.perform(post("/api/auth/logout").header("Authorization", "Bearer " + token))
                .andExpect(status().isNoContent());

        assertThat(revokedTokens.existsById(tokenId)).isTrue();
        @SuppressWarnings("unchecked")
        ArgumentCaptor<EventEnvelope<TokenRevoked>> sent = ArgumentCaptor.forClass(EventEnvelope.class);
        verify(amqp).convertAndSend(eq(Events.EXCHANGE), eq(Events.TOKEN_REVOKED), sent.capture());
        assertThat(sent.getValue().data().tokenId()).isEqualTo(tokenId);

        mvc.perform(get("/internal/revoked-tokens"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.tokenId == '" + tokenId + "')]").exists());
    }

    @Test
    void deconnexionRepetee_uneSeuleRevocation() throws Exception {
        String token = login();

        mvc.perform(post("/api/auth/logout").header("Authorization", "Bearer " + token))
                .andExpect(status().isNoContent());
        mvc.perform(post("/api/auth/logout").header("Authorization", "Bearer " + token))
                .andExpect(status().isNoContent());

        verify(amqp, times(1)).convertAndSend(eq(Events.EXCHANGE), eq(Events.TOKEN_REVOKED), any(Object.class));
    }

    @Test
    void deconnexionSansJeton_204_sansErreur() throws Exception {
        mvc.perform(post("/api/auth/logout")).andExpect(status().isNoContent());
        verify(amqp, never()).convertAndSend(anyString(), anyString(), any(Object.class));
    }

    @Test
    void deconnexionAvecJetonInvalide_204_sansErreur() throws Exception {
        mvc.perform(post("/api/auth/logout").header("Authorization", "Bearer jeton-invalide"))
                .andExpect(status().isNoContent());
        verify(amqp, never()).convertAndSend(anyString(), anyString(), any(Object.class));
    }
}
