import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';
export type CancellationReason = 'USER' | 'ADMIN' | 'ROOM_DEACTIVATED';

export interface Booking {
  id: number;
  roomId: number;
  roomCode: string;
  roomName?: string;
  userEmail: string;
  date: string;
  start: string;
  end: string;
  attendees: number;
  purpose: string;
  status: BookingStatus;
  cancellationReason: CancellationReason | null;
  createdAt: string;
  cancelledAt: string | null;
}

export interface BookingRequest {
  roomId: number;
  date: string;
  start: string;
  end: string;
  attendees: number;
  purpose: string;
}

export interface Occupancy {
  roomId: number;
  roomCode: string;
  start: string;
  end: string;
}

export const STUDENT_QUOTA = 3;

@Injectable({ providedIn: 'root' })
export class BookingsApi {
  private readonly http = inject(HttpClient);

  mine(): Observable<Booking[]> {
    return this.http.get<Booking[]>('/api/bookings/me');
  }

  all(): Observable<Booking[]> {
    return this.http.get<Booking[]>('/api/bookings');
  }

  book(request: BookingRequest): Observable<Booking> {
    return this.http.post<Booking>('/api/bookings', request);
  }

  cancel(id: number): Observable<Booking> {
    return this.http.post<Booking>(`/api/bookings/${id}/cancel`, null);
  }

  occupancy(date: string): Observable<Occupancy[]> {
    return this.http.get<Occupancy[]>('/api/bookings/occupancy', { params: { date } });
  }
}

export function startOf(booking: Pick<Booking, 'date' | 'start'>): Date {
  return new Date(`${booking.date}T${booking.start}`);
}

export function endOf(booking: Pick<Booking, 'date' | 'end'>): Date {
  return new Date(`${booking.date}T${booking.end}`);
}
