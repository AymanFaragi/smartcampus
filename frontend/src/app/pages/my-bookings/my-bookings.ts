import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Booking, BookingsApi, endOf, startOf } from '../../core/bookings';
import { Session } from '../../core/session';

type Tab = 'avenir' | 'passees' | 'annulees';

const TABS: { key: Tab; label: string; empty: string }[] = [
  { key: 'avenir', label: 'À VENIR', empty: 'Aucune réservation à venir.' },
  { key: 'passees', label: 'PASSÉES', empty: 'Aucune réservation passée.' },
  { key: 'annulees', label: 'ANNULÉES', empty: 'Aucune réservation annulée.' },
];

const MONTHS = ['JAN', 'FÉV', 'MAR', 'AVR', 'MAI', 'JUN', 'JUL', 'AOÛ', 'SEP', 'OCT', 'NOV', 'DÉC'];
const WEEKDAYS = ['DIM', 'LUN', 'MAR', 'MER', 'JEU', 'VEN', 'SAM'];
const LONG_DATE = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

export const STUDENT_MAX_UPCOMING = 3;

const REASONS = {
  USER: { label: 'PAR VOUS', tip: '' },
  ADMIN: {
    label: "PAR L'ADMINISTRATION",
    tip: "La réservation a été annulée par l'administration.",
  },
  ROOM_DEACTIVATED: {
    label: 'SALLE DÉSACTIVÉE',
    tip: "La salle a été désactivée par l'administration.",
  },
};

export interface BookingRow {
  booking: Booking;
  tab: Tab;
  day: string;
  month: string;
  weekday: string;
  longDate: string;
  time: string;
  duration: string;
  today: boolean;
  canCancel: boolean;
  status: string;
  statusClass: string;
  reason: string;
  reasonTip: string;
  metaLabel: string;
  meta: string;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function hhmm(time: string): string {
  return time.slice(0, 5);
}

export function durationLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) {
    return `${rest} MIN`;
  }
  return rest ? `${hours} H ${rest}` : `${hours} H`;
}

function shortDate(value: string | null): string {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  return `${pad(date.getDate())} ${MONTHS[date.getMonth()]}. ${date.getFullYear()}`;
}

function sameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

export function toRow(booking: Booking, now: Date): BookingRow {
  const start = startOf(booking);
  const end = endOf(booking);
  const cancelled = booking.status === 'CANCELLED';
  const tab: Tab = cancelled ? 'annulees' : end > now ? 'avenir' : 'passees';
  const started = start <= now;
  const today = tab === 'avenir' && sameDay(start, now);
  const reason = booking.cancellationReason ? REASONS[booking.cancellationReason] : null;

  let status = 'À VENIR';
  let statusClass = 'st';
  if (tab === 'passees') {
    status = 'TERMINÉE';
    statusClass = 'st done';
  } else if (started) {
    status = 'EN COURS';
    statusClass = 'st today';
  } else if (today) {
    status = "AUJOURD'HUI";
    statusClass = 'st today';
  }

  return {
    booking,
    tab,
    day: pad(start.getDate()),
    month: MONTHS[start.getMonth()],
    weekday: WEEKDAYS[start.getDay()],
    longDate: LONG_DATE.format(start),
    time: `${hhmm(booking.start)}–${hhmm(booking.end)}`,
    duration: durationLabel((end.getTime() - start.getTime()) / 60000),
    today,
    canCancel: tab === 'avenir' && !started,
    status,
    statusClass,
    reason: reason?.label ?? '',
    reasonTip: reason?.tip ?? '',
    metaLabel: cancelled ? 'ANNULÉE LE' : 'RÉSERVÉE LE',
    meta: shortDate(cancelled ? booking.cancelledAt : booking.createdAt),
  };
}

@Component({
  selector: 'app-my-bookings',
  imports: [RouterLink],
  templateUrl: './my-bookings.html',
  styleUrl: './my-bookings.css',
  host: { '(document:keydown.escape)': 'keep()' },
})
export class MyBookings {
  private readonly api = inject(BookingsApi);
  private readonly session = inject(Session);
  private toastTimer: ReturnType<typeof setTimeout> | undefined;

  protected readonly tabs = TABS;
  protected readonly skeleton = [0, 1, 2];

  /** null tant que la liste n'est pas chargée. */
  protected readonly bookings = signal<Booking[] | null>(null);
  protected readonly loadError = signal(false);
  protected readonly tab = signal<Tab>('avenir');
  protected readonly open = signal<number | null>(null);
  protected readonly asking = signal<BookingRow | null>(null);
  protected readonly cancelError = signal<string | null>(null);
  protected readonly cancelling = signal(false);
  protected readonly toast = signal<string | null>(null);

  protected readonly isStudent = computed(() => this.session.user()?.role === 'ETUDIANT');

  private readonly rows = computed(() => {
    const now = new Date();
    return (this.bookings() ?? []).map((booking) => toRow(booking, now));
  });

  protected readonly counts = computed(() => {
    const counts: Record<Tab, number> = { avenir: 0, passees: 0, annulees: 0 };
    for (const row of this.rows()) {
      counts[row.tab]++;
    }
    return counts;
  });

  protected readonly visible = computed(() => {
    const rows = this.rows().filter((row) => row.tab === this.tab());
    // À venir : la plus proche d'abord ; passées et annulées : la plus récente d'abord.
    return this.tab() === 'avenir' ? [...rows].reverse() : rows;
  });

  protected readonly upcoming = computed(
    () => this.rows().filter((row) => row.tab === 'avenir' && row.canCancel).length,
  );
  protected readonly pips = computed(() =>
    Array.from({ length: STUDENT_MAX_UPCOMING }, (_, i) => i < this.upcoming()),
  );

  protected readonly emptyText = computed(
    () => TABS.find((tab) => tab.key === this.tab())?.empty ?? '',
  );

  constructor() {
    this.load();
    inject(DestroyRef).onDestroy(() => clearTimeout(this.toastTimer));
  }

  protected load(): void {
    this.loadError.set(false);
    this.bookings.set(null);
    this.api.mine().subscribe({
      next: (bookings) => this.bookings.set(bookings),
      error: () => {
        this.bookings.set([]);
        this.loadError.set(true);
      },
    });
  }

  protected select(tab: Tab): void {
    this.tab.set(tab);
    this.open.set(null);
  }

  protected toggle(id: number): void {
    this.open.update((current) => (current === id ? null : id));
  }

  protected ask(row: BookingRow): void {
    this.cancelError.set(null);
    this.asking.set(row);
  }

  protected keep(): void {
    if (!this.cancelling()) {
      this.asking.set(null);
      this.cancelError.set(null);
    }
  }

  protected confirmCancel(): void {
    const row = this.asking();
    if (!row || this.cancelling()) {
      return;
    }
    this.cancelling.set(true);
    this.api.cancel(row.booking.id).subscribe({
      next: () => {
        this.cancelling.set(false);
        this.asking.set(null);
        this.open.set(null);
        // Une réservation annulée par l'utilisateur disparaît de sa liste (comme au rechargement).
        this.bookings.update((list) => (list ?? []).filter((b) => b.id !== row.booking.id));
        this.showToast(
          `Réservation annulée · ${row.booking.roomCode} · ${row.weekday.toLowerCase()}. ${row.day} ${row.month.toLowerCase()}.`,
        );
      },
      error: (error: unknown) => {
        this.cancelling.set(false);
        this.cancelError.set(cancelMessage(error));
      },
    });
  }

  private showToast(message: string): void {
    clearTimeout(this.toastTimer);
    this.toast.set(message);
    this.toastTimer = setTimeout(() => this.toast.set(null), 3500);
  }
}

function cancelMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse && error.status === 409) {
    return error.error?.detail === 'Réservation déjà annulée'
      ? 'Cette réservation est déjà annulée.'
      : 'Ce créneau a déjà commencé, il ne peut plus être annulé.';
  }
  if (error instanceof HttpErrorResponse && error.status === 404) {
    return 'Cette réservation est introuvable.';
  }
  return "L'annulation a échoué. Réessayez dans quelques instants.";
}
