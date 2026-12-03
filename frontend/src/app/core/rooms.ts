import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export type RoomType = 'SALLE_COURS' | 'AMPHI' | 'LABO' | 'SALLE_REUNION';
export type Equipment = 'PROJECTEUR' | 'TABLEAU_BLANC' | 'ORDINATEURS' | 'VISIO';

export interface Room {
  id: number;
  code: string;
  name: string;
  building: string;
  floor: number;
  capacity: number;
  type: RoomType;
  equipment: Equipment[];
  active: boolean;
  openIncidents: number;
}

/** Une page de résultats ; « page » commence à 0, comme côté serveur. */
export interface RoomPage {
  items: Room[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}

/** Critères de recherche ; une valeur vide (null, 0, liste vide, false) ne filtre pas. */
export interface RoomSearch {
  building: string | null;
  type: RoomType | null;
  minCapacity: number;
  equipment: Equipment[];
  withoutProblems: boolean;
}

export const NO_SEARCH: RoomSearch = {
  building: null,
  type: null,
  minCapacity: 0,
  equipment: [],
  withoutProblems: false,
};

/** Champs d'une salle saisis par l'administration. */
export interface RoomInput {
  code: string;
  name: string;
  building: string;
  floor: number;
  capacity: number;
  type: RoomType;
  equipment: Equipment[];
}

/** Recherche de l'administration : salles actives et désactivées. */
export interface AdminSearch {
  q: string;
  building: string | null;
  type: RoomType | null;
  active: boolean | null;
}

export const BUILDINGS: readonly { value: string; label: string }[] = [
  { value: 'A', label: 'Bâtiment A' },
  { value: 'B', label: 'Bâtiment B' },
  { value: 'C', label: 'Bâtiment C' },
  { value: 'AMPHI', label: 'Amphis' },
];

export const ROOM_TYPES: Record<RoomType, string> = {
  SALLE_COURS: 'Salle de cours',
  AMPHI: 'Amphithéâtre',
  LABO: 'Labo',
  SALLE_REUNION: 'Salle de réunion',
};

/** Dans l'ordre d'affichage (le même que côté serveur). */
export const EQUIPMENT: readonly Equipment[] = [
  'PROJECTEUR',
  'TABLEAU_BLANC',
  'ORDINATEURS',
  'VISIO',
];

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  PROJECTEUR: 'Projecteur',
  TABLEAU_BLANC: 'Tableau blanc',
  ORDINATEURS: 'Ordinateurs',
  VISIO: 'Visioconférence',
};

/** Libellés courts (en-tête des tuiles, lignes de la liste). */
export const ROOM_TYPES_SHORT: Record<RoomType, string> = {
  SALLE_COURS: 'COURS',
  AMPHI: 'AMPHI',
  LABO: 'LABO',
  SALLE_REUNION: 'RÉUNION',
};

/** « BÂT. A · ÉT. 2 », « BÂT. C · RDC » ; les amphis ont leur propre bâtiment. */
export function location(room: Room): string {
  if (room.building === 'AMPHI') {
    return room.floor === 0 ? 'AMPHIS · RDC' : `AMPHIS · ÉT. ${room.floor}`;
  }
  return `BÂT. ${room.building} · ${room.floor === 0 ? 'RDC' : 'ÉT. ' + room.floor}`;
}

/** Libellé du bâtiment : « Bâtiment A » ou « Amphis ». */
export function buildingLabel(building: string): string {
  return BUILDINGS.find((b) => b.value === building)?.label ?? `Bâtiment ${building}`;
}

export function problemLabel(count: number): string {
  return count === 1 ? '1 PROBLÈME' : `${count} PROBLÈMES`;
}

/** Remplissage de la jauge de capacité (racine carrée : les petites salles restent visibles). */
export function capacityPercent(capacity: number): number {
  return Math.min(100, Math.round(Math.sqrt(capacity / 220) * 100));
}

@Injectable({ providedIn: 'root' })
export class Rooms {
  private readonly http = inject(HttpClient);

  list(search: RoomSearch = NO_SEARCH, page = 0, size = 20): Observable<RoomPage> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (search.building) {
      params = params.set('building', search.building);
    }
    if (search.type) {
      params = params.set('type', search.type);
    }
    if (search.minCapacity > 0) {
      params = params.set('minCapacity', search.minCapacity);
    }
    for (const item of search.equipment) {
      params = params.append('equipment', item);
    }
    if (search.withoutProblems) {
      params = params.set('withoutProblems', true);
    }
    return this.http.get<RoomPage>('/api/rooms', { params });
  }

  get(id: number): Observable<Room> {
    return this.http.get<Room>(`/api/rooms/${id}`);
  }

  listAll(search: AdminSearch, page = 0, size = 20): Observable<RoomPage> {
    let params = new HttpParams().set('includeInactive', true).set('page', page).set('size', size);
    if (search.q.trim()) {
      params = params.set('q', search.q.trim());
    }
    if (search.building) {
      params = params.set('building', search.building);
    }
    if (search.type) {
      params = params.set('type', search.type);
    }
    if (search.active !== null) {
      params = params.set('active', search.active);
    }
    return this.http.get<RoomPage>('/api/rooms', { params });
  }

  create(room: RoomInput): Observable<Room> {
    return this.http.post<Room>('/api/rooms', room);
  }

  update(id: number, room: RoomInput): Observable<Room> {
    return this.http.put<Room>(`/api/rooms/${id}`, room);
  }

  setActive(id: number, active: boolean): Observable<Room> {
    return this.http.patch<Room>(`/api/rooms/${id}/status`, { active });
  }
}
