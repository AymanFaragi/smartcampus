import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';

import { Booking, BookingsApi } from '../../core/api/bookings';
import { Loadable, loadable, valueOf } from '../../shared/loadable';
import { BookingRow, cancelMessage, toRow } from '../my-bookings/my-bookings';

const TOAST_MS = 3500;

type Filter = BookingRow['tab'] | 'toutes';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'avenir', label: 'À venir' },
  { key: 'passees', label: 'Passées' },
  { key: 'annulees', label: 'Annulées' },
  { key: 'toutes', label: 'Toutes' },
];

function matches(row: BookingRow, filter: Filter): boolean {
  return filter === 'toutes' || row.tab === filter;
}

@Component({
  selector: 'app-admin-bookings',
  imports: [RouterLink],
  templateUrl: './admin-bookings.html',
  styleUrl: './admin-bookings.css',
  host: { '(document:keydown.escape)': 'keep()' },
})
export class AdminBookings {
  private readonly api = inject(BookingsApi);
  private toastTimer: ReturnType<typeof setTimeout> | undefined;

  private readonly reloads = signal(0);
  protected readonly state = toSignal(
    toObservable(this.reloads).pipe(switchMap(() => loadable(this.api.all()))),
    { initialValue: { kind: 'loading' } as Loadable<Booking[]> },
  );

  protected readonly filters = FILTERS;
  protected readonly filter = signal<Filter>('avenir');
  protected readonly q = signal('');
  protected readonly asking = signal<BookingRow | null>(null);
  protected readonly cancelling = signal(false);
  protected readonly cancelError = signal<string | null>(null);
  protected readonly toast = signal<string | null>(null);

  private readonly rows = computed(() => {
    const now = new Date();
    return valueOf(this.state(), []).map((booking) => toRow(booking, now));
  });
  protected readonly counts = computed(() =>
    Object.fromEntries(
      FILTERS.map((f) => [f.key, this.rows().filter((row) => matches(row, f.key)).length]),
    ),
  );
  protected readonly visible = computed(() => {
    const q = this.q().trim().toLowerCase();
    const rows = this.rows().filter(
      (row) =>
        matches(row, this.filter()) &&
        `${row.booking.roomCode} ${row.booking.userEmail} ${row.booking.purpose}`
          .toLowerCase()
          .includes(q),
    );
    // L'API renvoie les plus récentes d'abord ; à venir, on veut la plus proche en premier.
    return this.filter() === 'avenir' ? rows.reverse() : rows;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.toastTimer));
  }

  protected reload(): void {
    this.reloads.update((n) => n + 1);
  }

  protected reasonOf(row: BookingRow): string {
    return row.booking.cancellationReason === 'USER' ? 'PAR LE DEMANDEUR' : row.reason;
  }

  protected ask(row: BookingRow): void {
    this.cancelError.set(null);
    this.asking.set(row);
  }

  protected keep(): void {
    if (!this.cancelling()) {
      this.asking.set(null);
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
        this.show(`Réservation annulée · ${row.booking.roomCode} · ${row.booking.userEmail}`);
        this.reload();
      },
      error: (error: unknown) => {
        this.cancelling.set(false);
        this.cancelError.set(cancelMessage(error));
      },
    });
  }

  private show(message: string): void {
    clearTimeout(this.toastTimer);
    this.toast.set(message);
    this.toastTimer = setTimeout(() => this.toast.set(null), TOAST_MS);
  }
}
