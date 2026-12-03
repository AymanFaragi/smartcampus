package ma.ensak.smartcampus.common.security;

import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties("smartcampus.security")
public record PublicPathsProperties(@DefaultValue({}) List<String> publicPaths) {
}
