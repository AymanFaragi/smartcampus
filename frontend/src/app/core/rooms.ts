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
  VISIO: 'Visio',
};

/** « BÂT. A · ÉTAGE 2 » ; les amphis ont leur propre bâtiment. */
export function location(room: Room): string {
  const building = room.building === 'AMPHI' ? 'AMPHI' : `BÂT. ${room.building}`;
  return room.floor === 0 ? `${building} · RDC` : `${building} · ÉTAGE ${room.floor}`;
}

export function problemLabel(count: number): string {
  return count === 1 ? '1 PROBLÈME' : `${count} PROBLÈMES`;
}

@Injectable({ providedIn: 'root' })
export class Rooms {
  private readonly http = inject(HttpClient);

  list(page = 0, size = 20): Observable<RoomPage> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<RoomPage>('/api/rooms', { params });
  }

  get(id: number): Observable<Room> {
    return this.http.get<Room>(`/api/rooms/${id}`);
  }
}
