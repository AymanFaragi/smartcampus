package ma.ensak.smartcampus.incident.incident;

public enum IncidentStatus {
    OUVERT,
    EN_COURS,
    RESOLU,
    REJETE;

    public boolean isClosed() {
        return this == RESOLU || this == REJETE;
    }
}
