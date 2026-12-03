import { Booking } from '../../core/bookings';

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

/** Première heure affichée et nombre d'heures du calendrier (08:00 → 20:00). */
export const FIRST_HOUR = 8;
export const HOURS = 12;

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** Lundi de la semaine en cours ; le dimanche (fermé), celui de la semaine suivante. */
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

/** « 10:30 » ou « 10:30:00 » → 10.5 */
export function hoursOf(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h + m / 60;
}

export function shortTime(time: string): string {
  return time.slice(0, 5);
}

/** 30 → « 30 min », 90 → « 1 h 30 », 120 → « 2 h » */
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

/** « AUJOURD'HUI », « DEMAIN », « DANS 3 JOURS » */
export function relativeDay(date: Date, today: Date): string {
  const days = Math.round((startOfDay(date).getTime() - startOfDay(today).getTime()) / 86_400_000);
  if (days === 0) {
    return "AUJOURD'HUI";
  }
  return days === 1 ? 'DEMAIN' : `DANS ${days} JOURS`;
}

/** « mercredi 3 décembre » */
export function longDate(date: Date): string {
  return `${LONG_WEEKDAYS[date.getDay()]} ${date.getDate() === 1 ? '1er' : date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** Fin d'une réservation, en heure locale. */
export function endOf(booking: Booking): Date {
  const date = parseDate(booking.date);
  const hours = hoursOf(booking.end);
  date.setHours(Math.floor(hours), Math.round((hours % 1) * 60));
  return date;
}

/** Réservations confirmées pas encore terminées, de la plus proche à la plus lointaine. */
export function upcoming(bookings: readonly Booking[], now: Date): Booking[] {
  return bookings
    .filter((b) => b.status === 'CONFIRMED' && endOf(b) > now)
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
}

/** « 10:00–12:00 » */
export function timeRange(booking: Booking): string {
  return `${shortTime(booking.start)}–${shortTime(booking.end)}`;
}
