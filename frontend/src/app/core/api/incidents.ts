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
  adminComment?: string | null;
  resolvedAt?: string | null;
  reporterEmail?: string | null;
}

export interface IncidentInput {
  roomId: number;
  category: IncidentCategory;
  description: string;
}

export interface IncidentChange {
  status?: IncidentStatus;
  priority?: IncidentPriority;
  comment?: string;
}

export const MIN_DESCRIPTION = 10;
export const MAX_DESCRIPTION = 1000;

export const CATEGORY_LABELS: Record<IncidentCategory, string> = {
  EQUIPEMENT: 'Équipement',
  PROPRETE: 'Propreté',
  CHAUFFAGE_CLIM: 'Chauffage / clim',
  ELECTRICITE: 'Électricité',
  AUTRE: 'Autre',
};

export const CATEGORIES = Object.keys(CATEGORY_LABELS) as IncidentCategory[];

export const STATUS_LABELS: Record<IncidentStatus, string> = {
  OUVERT: 'OUVERT',
  EN_COURS: 'EN COURS',
  RESOLU: 'RÉSOLU',
  REJETE: 'REJETÉ',
};

export const PRIORITY_LABELS: Record<IncidentPriority, string> = {
  HAUTE: 'Haute',
  NORMALE: 'Normale',
  BASSE: 'Basse',
};

export const PRIORITIES = Object.keys(PRIORITY_LABELS) as IncidentPriority[];

export function isActive(incident: Incident): boolean {
  return incident.status === 'OUVERT' || incident.status === 'EN_COURS';
}

export function incidentNumber(incident: Incident): string {
  return `#${String(incident.id).padStart(4, '0')}`;
}

@Injectable({ providedIn: 'root' })
export class Incidents {
  private readonly http = inject(HttpClient);

  report(input: IncidentInput): Observable<Incident> {
    return this.http.post<Incident>('/api/incidents', input);
  }

  mine(): Observable<Incident[]> {
    return this.http.get<Incident[]>('/api/incidents/me');
  }

  forRoom(roomId: number): Observable<Incident[]> {
    return this.http.get<Incident[]>(`/api/incidents/rooms/${roomId}`);
  }

  all(): Observable<Incident[]> {
    return this.http.get<Incident[]>('/api/incidents');
  }

  withStatus(status: IncidentStatus): Observable<Incident[]> {
    return this.http.get<Incident[]>('/api/incidents', {
      params: new HttpParams().set('status', status),
    });
  }

  update(id: number, change: IncidentChange): Observable<Incident> {
    return this.http.patch<Incident>(`/api/incidents/${id}`, change);
  }
}
