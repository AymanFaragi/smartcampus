import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

/** Réservation telle que renvoyée par booking-service (dates ISO, heures « HH:mm »). */
export interface Booking {
  id: number;
  roomId: number;
  roomCode: string;
  roomName?: string;
  date: string;
  start: string;
  end: string;
  attendees: number;
  purpose?: string;
  status: BookingStatus;
}

/** Un étudiant a au plus trois réservations à venir. */
export const STUDENT_QUOTA = 3;

@Injectable({ providedIn: 'root' })
export class Bookings {
  private readonly http = inject(HttpClient);

  mine(): Observable<Booking[]> {
    return this.http.get<Booking[]>('/api/bookings/me');
  }

  cancel(id: number): Observable<Booking> {
    return this.http.post<Booking>(`/api/bookings/${id}/cancel`, null);
  }
}
