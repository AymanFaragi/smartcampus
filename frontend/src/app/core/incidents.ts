import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export type IncidentStatus = 'OUVERT' | 'EN_COURS' | 'RESOLU' | 'REJETE';
export type IncidentPriority = 'BASSE' | 'NORMALE' | 'HAUTE';
export type IncidentCategory =
  'EQUIPEMENT' | 'PROPRETE' | 'CHAUFFAGE_CLIM' | 'ELECTRICITE' | 'AUTRE';

export interface Incident {
  id: number;
  roomId: number;
  roomCode: string;
  category: IncidentCategory;
  description: string;
  priority: IncidentPriority;
  status: IncidentStatus;
  createdAt: string;
}

export const CATEGORY_LABELS: Record<IncidentCategory, string> = {
  EQUIPEMENT: 'Équipement',
  PROPRETE: 'Propreté',
  CHAUFFAGE_CLIM: 'Chauffage / clim',
  ELECTRICITE: 'Électricité',
  AUTRE: 'Autre',
};

@Injectable({ providedIn: 'root' })
export class Incidents {
  private readonly http = inject(HttpClient);

  mine(): Observable<Incident[]> {
    return this.http.get<Incident[]>('/api/incidents/me');
  }

  /** Signalements d'un statut donné (administration). */
  withStatus(status: IncidentStatus): Observable<Incident[]> {
    return this.http.get<Incident[]>('/api/incidents', {
      params: new HttpParams().set('status', status),
    });
  }
}
