package ma.ensak.smartcampus.incident.incident;

import java.util.EnumSet;
import java.util.Set;

public enum IncidentStatus {
    OUVERT,
    EN_COURS,
    RESOLU,
    REJETE;

    public static final Set<IncidentStatus> ACTIVE = EnumSet.of(OUVERT, EN_COURS);

    public boolean isClosed() {
        return this == RESOLU || this == REJETE;
    }
}
