package ma.ensak.smartcampus.incident.incident;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "incidents")
public class Incident {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long roomId;

    @Column(nullable = false, length = 20)
    private String roomCode;

    @Column(nullable = false)
    private Long reporterId;

    @Column(nullable = false)
    private String reporterEmail;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private IncidentCategory category;

    @Column(nullable = false, length = 1000)
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private IncidentPriority priority = IncidentPriority.NORMALE;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private IncidentStatus status = IncidentStatus.OUVERT;

    @Column(length = 1000)
    private String adminComment;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    private LocalDateTime resolvedAt;

    protected Incident() {
    }

    public Incident(Long roomId, String roomCode, Long reporterId, String reporterEmail, IncidentCategory category,
                    String description, LocalDateTime createdAt) {
        this.roomId = roomId;
        this.roomCode = roomCode;
        this.reporterId = reporterId;
        this.reporterEmail = reporterEmail;
        this.category = category;
        this.description = description;
        this.createdAt = createdAt;
    }

    public Long getId() {
        return id;
    }

    public Long getRoomId() {
        return roomId;
    }

    public String getRoomCode() {
        return roomCode;
    }

    public Long getReporterId() {
        return reporterId;
    }

    public String getReporterEmail() {
        return reporterEmail;
    }

    public IncidentCategory getCategory() {
        return category;
    }

    public String getDescription() {
        return description;
    }

    public IncidentPriority getPriority() {
        return priority;
    }

    public IncidentStatus getStatus() {
        return status;
    }

    public String getAdminComment() {
        return adminComment;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getResolvedAt() {
        return resolvedAt;
    }

    public void prioritize(IncidentPriority priority) {
        this.priority = priority;
    }

    public void comment(String comment) {
        this.adminComment = comment;
    }

    public void startHandling() {
        this.status = IncidentStatus.EN_COURS;
    }

    public void close(IncidentStatus outcome, LocalDateTime at) {
        this.status = outcome;
        this.resolvedAt = at;
    }
}
