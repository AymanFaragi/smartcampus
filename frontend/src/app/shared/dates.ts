import { Booking, endOf } from '../core/api/bookings';

export const WEEKDAYS = ['DIM', 'LUN', 'MAR', 'MER', 'JEU', 'VEN', 'SAM'];
export const LONG_WEEKDAYS = [
  'dimanche',
  'lundi',
  'mardi',
  'mercredi',
  'jeudi',
  'vendredi',
  'samedi',
];
export const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];
export const SHORT_MONTHS = [
  'JANV',
  'FÉVR',
  'MARS',
  'AVR',
  'MAI',
  'JUIN',
  'JUIL',
  'AOÛT',
  'SEPT',
  'OCT',
  'NOV',
  'DÉC',
];

export const FIRST_HOUR = 8;
export const HOURS = 12;

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function mondayOf(date: Date): Date {
  const day = date.getDay();
  return addDays(startOfDay(date), day === 0 ? 1 : 1 - day);
}

export function isoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${String(date.getDate()).padStart(2, '0')}`;
}

export function parseDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function hoursOf(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h + m / 60;
}

export function shortTime(time: string): string {
  return time.slice(0, 5);
}

export function durationLabel(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} min`;
  }
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} h${rest ? ' ' + String(rest).padStart(2, '0') : ''}`;
}

export function bookingMinutes(booking: Booking): number {
  return Math.round((hoursOf(booking.end) - hoursOf(booking.start)) * 60);
}

export function relativeDay(date: Date, today: Date): string {
  const days = Math.round((startOfDay(date).getTime() - startOfDay(today).getTime()) / 86_400_000);
  if (days === 0) {
    return "AUJOURD'HUI";
  }
  return days === 1 ? 'DEMAIN' : `DANS ${days} JOURS`;
}

export function longDate(date: Date): string {
  return `${LONG_WEEKDAYS[date.getDay()]} ${date.getDate() === 1 ? '1er' : date.getDate()} ${MONTHS[date.getMonth()]}`;
}

export function clockTime(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function timestamp(date: Date): string {
  return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]} ${date.getFullYear()} · ${clockTime(date)}`;
}

export function upcoming(bookings: readonly Booking[], now: Date): Booking[] {
  return bookings
    .filter((b) => b.status === 'CONFIRMED' && endOf(b) > now)
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
}

export function timeRange(booking: Booking): string {
  return `${shortTime(booking.start)}–${shortTime(booking.end)}`;
}

/** Première demi-heure encore possible aujourd'hui : 0 = 08:00, 24 = plus rien. */
export function firstSlot(now: Date): number {
  const minutes = now.getHours() * 60 + now.getMinutes() - FIRST_HOUR * 60;
  return Math.max(0, Math.ceil(minutes / 30));
}

/** Aujourd'hui, ou le jour ouvré suivant si la journée est finie. */
export function defaultDay(now: Date): Date {
  let day = startOfDay(now);
  if (firstSlot(now) >= HOURS * 2) {
    day = addDays(day, 1);
  }
  return day.getDay() === 0 ? addDays(day, 1) : day;
}
