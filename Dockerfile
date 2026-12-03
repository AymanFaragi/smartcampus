FROM eclipse-temurin:17-jre-alpine

ARG SERVICE

WORKDIR /app

RUN addgroup -S app && adduser -S app -G app

COPY --chown=app:app ${SERVICE}/target/${SERVICE}.jar app.jar

USER app

ENV SERVER_PORT=8080 \
    JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75"

EXPOSE 8080

HEALTHCHECK --interval=10s --timeout=5s --start-period=40s --retries=3 \
  CMD wget -qO- http://localhost:8080/actuator/health/readiness || exit 1

ENTRYPOINT ["java", "-jar", "app.jar"]
