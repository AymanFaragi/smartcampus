import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Observable, map, of, switchMap } from 'rxjs';

import { Account, Accounts, isLocked } from '../../core/accounts';
import { Booking, Bookings } from '../../core/bookings';
import { Incidents } from '../../core/incidents';
import { Session } from '../../core/session';
import { AdminTiles } from './admin-tiles';
import {
  SHORT_MONTHS,
  WEEKDAYS,
  addDays,
  bookingMinutes,
  durationLabel,
  endOf,
  isoDate,
  longDate,
  mondayOf,
  parseDate,
  relativeDay,
  timeRange,
  upcoming,
} from './dates';
import { Loadable, loadable } from './loadable';
import { QuickSearch } from './quick-search';
import { SideTiles } from './side-tiles';
import { WeekCalendar } from './week-calendar';

const MINUTE = 60_000;
const TOAST_MS = 4000;

/** « amina.bennani@… » → « Amina » */
export function firstName(email: string): string {
  const first = email.split('@')[0].split(/[._-]/)[0] ?? '';
  return first ? first[0].toUpperCase() + first.slice(1).toLowerCase() : '';
}

/** Première page après la connexion : semaine, prochaine réservation, signalements, raccourcis. */
@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, AdminTiles, QuickSearch, SideTiles, WeekCalendar],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
  host: { '(document:keydown.escape)': 'closeDialogs()' },
})
export class Dashboard {
  private readonly bookingsApi = inject(Bookings);
  private readonly incidentsApi = inject(Incidents);
  private readonly accountsApi = inject(Accounts);
  private readonly session = inject(Session);
  private toastTimer: ReturnType<typeof setTimeout> | undefined;

  protected readonly now = signal(new Date());
  protected readonly admin = computed(() => this.session.user()?.role === 'ADMIN');
  protected readonly student = computed(() => this.session.user()?.role === 'ETUDIANT');
  protected readonly name = computed(() => firstName(this.session.user()?.email ?? ''));

  private readonly reloadBookings = signal(0);
  private readonly reloadAccounts = signal(0);

  protected readonly bookings = toSignal(
    toObservable(this.reloadBookings).pipe(switchMap(() => loadable(this.bookingsApi.mine()))),
    { initialValue: { kind: 'loading' } as Loadable<Booking[]> },
  );
  protected readonly myIncidents = toSignal(loadable(this.incidentsApi.mine()), {
    initialValue: { kind: 'loading' },
  });
  /** Les blocs « À traiter » ne sont chargés que pour l'administrateur. */
  protected readonly openIncidents = toSignal(
    this.forAdmin(() => loadable(this.incidentsApi.withStatus('OUVERT'))),
    { initialValue: { kind: 'loading' } },
  );
  protected readonly locked = toSignal(
    this.forAdmin(() =>
      toObservable(this.reloadAccounts).pipe(
        switchMap(() =>
          loadable(
            this.accountsApi.list().pipe(map((all) => all.filter((a) => isLocked(a, new Date())))),
          ),
        ),
      ),
    ),
    { initialValue: { kind: 'loading' } as Loadable<Account[]> },
  );

  protected readonly confirmed = computed(() => {
    const state = this.bookings();
    return state.kind === 'ready' ? state.value.filter((b) => b.status === 'CONFIRMED') : [];
  });

  protected readonly upcoming = computed<Loadable<Booking[]>>(() => {
    const state = this.bookings();
    return state.kind === 'ready'
      ? { kind: 'ready', value: upcoming(state.value, this.now()) }
      : state;
  });

  /** « Lundi 1er décembre · 09:40 » */
  protected readonly today = computed(() => {
    const now = this.now();
    const label = longDate(now);
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    return `${label[0].toUpperCase()}${label.slice(1)} · ${time}`;
  });

  /** Réservations encore à venir cette semaine (lundi → samedi). */
  protected readonly thisWeek = computed(() => {
    const state = this.upcoming();
    if (state.kind !== 'ready') {
      return null;
    }
    const monday = mondayOf(this.now());
    const saturday = isoDate(addDays(monday, 5));
    return state.value.filter((b) => b.date >= isoDate(monday) && b.date <= saturday).length;
  });

  protected readonly opened = signal<Booking | null>(null);
  protected readonly cancelling = signal<Booking | null>(null);
  protected readonly unlocking = signal<Account | null>(null);
  protected readonly busy = signal(false);
  protected readonly toast = signal<string | null>(null);

  protected readonly detail = computed(() => {
    const booking = this.opened();
    if (!booking) {
      return null;
    }
    const date = parseDate(booking.date);
    const day = `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}.`;
    const past = endOf(booking) <= this.now();
    return {
      booking,
      kicker: past ? `${day} · PASSÉE` : `${day} · ${relativeDay(date, this.now())}`,
      time: timeRange(booking),
      duration: durationLabel(bookingMinutes(booking)),
      people: `${booking.attendees} personne${booking.attendees > 1 ? 's' : ''}`,
      past,
    };
  });

  protected readonly cancelText = computed(() => {
    const booking = this.cancelling();
    return booking
      ? `Annuler la réservation du ${longDate(parseDate(booking.date))}, ${timeRange(booking)}, salle ${booking.roomCode} ?`
      : '';
  });

  constructor() {
    const clock = setInterval(() => this.now.set(new Date()), MINUTE);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(clock);
      clearTimeout(this.toastTimer);
    });
  }

  protected askCancel(booking: Booking): void {
    this.opened.set(null);
    this.cancelling.set(booking);
  }

  protected confirmCancel(): void {
    const booking = this.cancelling();
    if (!booking || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.bookingsApi.cancel(booking.id).subscribe({
      next: () => this.done('Réservation annulée', () => this.reloadBookings.update((n) => n + 1)),
      error: () => this.done('Annulation impossible. Réessayez dans quelques instants.'),
    });
  }

  protected confirmUnlock(): void {
    const account = this.unlocking();
    if (!account || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.accountsApi.unlock(account.id).subscribe({
      next: () => this.done('Compte déverrouillé', () => this.reloadAccounts.update((n) => n + 1)),
      error: () => this.done('Déverrouillage impossible. Réessayez dans quelques instants.'),
    });
  }

  protected closeDialogs(): void {
    this.opened.set(null);
    this.cancelling.set(null);
    this.unlocking.set(null);
  }

  private forAdmin<T>(load: () => Observable<Loadable<T>>): Observable<Loadable<T>> {
    return this.session.user()?.role === 'ADMIN' ? load() : of<Loadable<T>>({ kind: 'loading' });
  }

  private done(message: string, then?: () => void): void {
    this.busy.set(false);
    this.closeDialogs();
    then?.();
    clearTimeout(this.toastTimer);
    this.toast.set(message);
    this.toastTimer = setTimeout(() => this.toast.set(null), TOAST_MS);
  }
}
