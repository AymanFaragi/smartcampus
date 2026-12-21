import { HttpErrorResponse } from '@angular/common/http';

import { Occupancy } from '../../core/api/bookings';
import { Room, RoomType } from '../../core/api/rooms';
import {
  LONG_WEEKDAYS,
  WEEKDAYS,
  addDays,
  isoDate,
  parseDate,
  startOfDay,
} from '../../shared/dates';
import { defaultDay, firstSlot } from '../dashboard/quick-search/quick-search';
import { slotTime } from '../room-detail/room-booking/room-booking';

/** Demi-heures de 8 h à 20 h : 0 = 08:00, 24 = 20:00 (fin exclue). */
export const SLOTS = 24;
export const MAX_SLOTS = 8;
export const DAYS_AHEAD = 30;
export const MAX_PEOPLE = 300;

const SHORT_MONTHS = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];

export interface Busy {
  start: number;
  end: number;
}

export interface Filters {
  people: number;
  type: RoomType | null;
  building: string | null;
}

export interface Start {
  day: Date;
  start: number;
  end: number;
  people: number;
  room: number | null;
  /** Vrai si l'adresse donne déjà un créneau : on passe directement aux salles. */
  ready: boolean;
}

export type Outcome =
  | { kind: 'taken' }
  | { kind: 'limit' }
  | { kind: 'gone' }
  | { kind: 'invalid'; message: string }
  | { kind: 'down' };

export { slotTime };

/** "10:30" ou "10:30:00" → 5 ; null hors de la grille. */
export function slotOf(time: string | undefined): number | null {
  const match = /^(\d{2}):(\d{2})/.exec(time ?? '');
  if (!match) {
    return null;
  }
  const minutes = Number(match[1]) * 60 + Number(match[2]) - 8 * 60;
  if (minutes % 30 || minutes < 0 || minutes > SLOTS * 30) {
    return null;
  }
  return minutes / 30;
}

function minutesOf(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m - 8 * 60;
}

export function busyByRoom(occupancy: readonly Occupancy[]): Map<number, Busy[]> {
  const map = new Map<number, Busy[]>();
  for (const o of occupancy) {
    const busy = {
      start: Math.max(0, Math.floor(minutesOf(o.start) / 30)),
      end: Math.min(SLOTS, Math.ceil(minutesOf(o.end) / 30)),
    };
    map.set(o.roomId, [...(map.get(o.roomId) ?? []), busy]);
  }
  return map;
}

export function overlaps(busy: readonly Busy[] | undefined, start: number, end: number): boolean {
  return (busy ?? []).some((b) => start < b.end && end > b.start);
}

export function minSlot(day: Date, now: Date): number {
  return isoDate(day) === isoDate(now) ? firstSlot(now) : 0;
}

export function lastDay(now: Date): Date {
  return addDays(startOfDay(now), DAYS_AHEAD);
}

/** Mêmes règles que booking-service, pour prévenir avant l'envoi. */
export function slotErrors(day: Date, start: number, end: number, now: Date): string[] {
  const errors: string[] = [];
  if (day.getDay() === 0) {
    errors.push('Les réservations sont possibles du lundi au samedi');
  }
  if (day < startOfDay(now) || start < minSlot(day, now)) {
    errors.push('Ce créneau est déjà passé');
  }
  if (day > lastDay(now)) {
    errors.push("Réservation possible au plus 30 jours à l'avance");
  }
  if (end - start < 1 || end - start > MAX_SLOTS || end > SLOTS) {
    errors.push('Durée entre 30 minutes et 4 heures');
  }
  return errors;
}

export function matches(room: Room, filters: Filters): boolean {
  return (
    room.capacity >= filters.people &&
    (filters.type === null || room.type === filters.type) &&
    (filters.building === null || room.building === filters.building)
  );
}

export function byCapacity(a: Room, b: Room): number {
  return a.capacity - b.capacity || a.code.localeCompare(b.code);
}

export function durationLabel(slots: number): string {
  if (slots < 1) {
    return '—';
  }
  const hours = Math.floor(slots / 2);
  if (!hours) {
    return '30 MIN';
  }
  return `${hours} H${slots % 2 ? ' 30' : ''}`;
}

/** "JEU 03/12" */
export function shortDay(day: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${WEEKDAYS[day.getDay()]} ${pad(day.getDate())}/${pad(day.getMonth() + 1)}`;
}

/** "jeudi 3 déc." */
export function longDay(day: Date): string {
  return `${LONG_WEEKDAYS[day.getDay()]} ${day.getDate()} ${SHORT_MONTHS[day.getMonth()]}`;
}

function toNumber(value: string | undefined): number | null {
  const n = Number(value);
  return value && Number.isInteger(n) && n > 0 ? n : null;
}

/** Valeurs de départ, lues dans l'adresse (?salle&date&debut&fin&capacite). */
export function startFrom(
  query: { salle?: string; date?: string; debut?: string; fin?: string; capacite?: string },
  now: Date,
): Start {
  const fallbackDay = defaultDay(now);
  const day = query.date && /^\d{4}-\d{2}-\d{2}$/.test(query.date) ? parseDate(query.date) : null;
  const start = slotOf(query.debut);
  const end = slotOf(query.fin);
  const people = Math.min(MAX_PEOPLE, toNumber(query.capacite) ?? 1);
  const room = toNumber(query.salle);

  if (day && start !== null && end !== null && start < SLOTS) {
    return { day, start, end, people, room, ready: true };
  }
  const first = Math.min(minSlot(fallbackDay, now), SLOTS - 2);
  return { day: fallbackDay, start: first, end: first + 2, people, room, ready: false };
}

/** Traduit une erreur de POST /api/bookings en état à afficher. */
export function outcomeOf(error: unknown): Outcome {
  if (!(error instanceof HttpErrorResponse)) {
    return { kind: 'down' };
  }
  const detail: string = typeof error.error?.detail === 'string' ? error.error.detail : '';
  if (error.status === 404) {
    return { kind: 'gone' };
  }
  if (error.status === 409) {
    if (detail.includes('étudiant')) {
      return { kind: 'limit' };
    }
    return detail.includes('désactivée') ? { kind: 'gone' } : { kind: 'taken' };
  }
  if (error.status === 400) {
    return { kind: 'invalid', message: detail || 'La demande est invalide.' };
  }
  return { kind: 'down' };
}
