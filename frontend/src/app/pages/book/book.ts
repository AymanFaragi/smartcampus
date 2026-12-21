import {
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { map, switchMap } from 'rxjs';

import { Booking, BookingsApi, Occupancy } from '../../core/api/bookings';
import { NO_SEARCH, Room, RoomType, Rooms } from '../../core/api/rooms';
import { isoDate } from '../../shared/dates';
import { Loadable, loadable, valueOf } from '../../shared/loadable';
import {
  MAX_SLOTS,
  SLOTS,
  busyByRoom,
  byCapacity,
  durationLabel,
  lastDay,
  longDay,
  matches,
  minSlot,
  outcomeOf,
  overlaps,
  shortDay,
  slotErrors,
  slotTime,
  startFrom,
} from './book-logic';
import { Confirmation, ConfirmPanel, Result } from './confirm-panel/confirm-panel';
import { FreeRooms } from './free-rooms/free-rooms';
import { OccupancyChart } from './occupancy-chart/occupancy-chart';
import { SlotBar } from './slot-bar/slot-bar';

const LOADING = { kind: 'loading' } as const;

@Component({
  selector: 'app-book-room',
  imports: [SlotBar, OccupancyChart, FreeRooms, ConfirmPanel],
  templateUrl: './book.html',
  styleUrl: './book.css',
})
export class BookRoom {
  private readonly roomsApi = inject(Rooms);
  private readonly bookingsApi = inject(BookingsApi);
  private toastTimer: ReturnType<typeof setTimeout> | undefined;

  // Paramètres d'adresse envoyés par la page d'une salle et le tableau de bord.
  readonly salle = input<string>();
  readonly date = input<string>();
  readonly debut = input<string>();
  readonly fin = input<string>();
  readonly capacite = input<string>();

  protected readonly now = new Date();

  private readonly initial = computed(() =>
    startFrom(
      {
        salle: this.salle(),
        date: this.date(),
        debut: this.debut(),
        fin: this.fin(),
        capacite: this.capacite(),
      },
      this.now,
    ),
  );

  protected readonly day = linkedSignal(() => this.initial().day);
  protected readonly start = linkedSignal(() => this.initial().start);
  protected readonly end = linkedSignal(() => this.initial().end);
  protected readonly people = linkedSignal(() => this.initial().people);
  protected readonly type = signal<RoomType | null>(null);
  protected readonly building = signal<string | null>(null);
  /** Un créneau venu de l'adresse mais invalide : on reste à l'étape 1 et on montre pourquoi. */
  private readonly initialBad = computed(() => {
    const s = this.initial();
    return s.ready && slotErrors(s.day, s.start, s.end, this.now).length > 0;
  });
  protected readonly step = linkedSignal<'slot' | 'rooms'>(() =>
    this.initial().ready && !this.initialBad() ? 'rooms' : 'slot',
  );
  protected readonly tried = linkedSignal(() => this.initialBad());
  protected readonly choice = linkedSignal<number | null>(() => this.initial().room);
  protected readonly result = signal<Result | null>(null);
  protected readonly failed = signal<number | null>(null);
  protected readonly booked = signal<Booking | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly sending = signal(false);
  protected readonly toast = signal<string | null>(null);

  private readonly retries = signal(0);
  private readonly refreshes = signal(0);

  private readonly roomsState = toSignal(
    toObservable(this.retries).pipe(
      switchMap(() =>
        loadable(this.roomsApi.list(NO_SEARCH, 0, 100).pipe(map((page) => page.items))),
      ),
    ),
    { initialValue: LOADING as Loadable<Room[]> },
  );

  private readonly occupancyKey = computed(
    () => `${isoDate(this.day())}|${this.retries()}|${this.refreshes()}`,
  );
  private readonly occupancyState = toSignal(
    toObservable(this.occupancyKey).pipe(
      switchMap((key) => loadable(this.bookingsApi.occupancy(key.split('|')[0]))),
    ),
    { initialValue: LOADING as Loadable<Occupancy[]> },
  );

  protected readonly loading = computed(
    () => this.roomsState().kind === 'loading' || this.occupancyState().kind === 'loading',
  );
  protected readonly down = computed(
    () => this.roomsState().kind === 'error' || this.occupancyState().kind === 'error',
  );
  protected readonly rooms = computed(() => valueOf(this.roomsState(), []));
  protected readonly busy = computed(() => busyByRoom(valueOf(this.occupancyState(), [])));

  protected readonly errors = computed(() =>
    slotErrors(this.day(), this.start(), this.end(), this.now),
  );
  protected readonly valid = computed(() => this.errors().length === 0);
  protected readonly badDay = computed(() => this.errors().some((e) => !e.startsWith('Durée')));
  protected readonly badDuration = computed(() => this.errors().some((e) => e.startsWith('Durée')));
  protected readonly firstFree = computed(() => minSlot(this.day(), this.now));

  private readonly pool = computed(() =>
    this.rooms()
      .filter((room) =>
        matches(room, { people: this.people(), type: this.type(), building: this.building() }),
      )
      .sort(byCapacity),
  );
  private isFree(room: Room): boolean {
    return this.valid() && !overlaps(this.busy().get(room.id), this.start(), this.end());
  }
  protected readonly chartFree = computed(() => this.pool().filter((r) => this.isFree(r)));
  protected readonly chartTaken = computed(() => this.pool().filter((r) => !this.isFree(r)));

  /** Salles libres, plus celle qui vient d'échouer ou d'être réservée (on la garde à sa place). */
  protected readonly listRooms = computed(() => {
    const kept = this.result() ? this.choice() : null;
    return this.pool().filter((r) => this.isFree(r) || r.id === kept || r.id === this.failed());
  });
  private readonly freeCount = computed(
    () => this.listRooms().filter((r) => r.id !== this.failed()).length,
  );

  protected readonly failure = computed(() => {
    const result = this.result();
    return result === 'taken' || result === 'gone' ? result : null;
  });
  protected readonly selected = computed(
    () => this.listRooms().find((r) => r.id === this.choice()) ?? null,
  );
  protected readonly missing = computed(() => {
    const id = this.choice();
    if (id === null || this.loading() || this.selected()) {
      return null;
    }
    return this.rooms().find((r) => r.id === id)?.code ?? null;
  });

  protected readonly dayShort = computed(() => shortDay(this.day()));
  protected readonly timeLabel = computed(
    () => `${slotTime(this.start())}–${slotTime(this.end())}`,
  );
  protected readonly duration = computed(() => durationLabel(this.end() - this.start()));
  protected readonly lastLabel = computed(() => {
    const last = lastDay(this.now);
    return `JUSQU'AU ${String(last.getDate()).padStart(2, '0')}/${String(last.getMonth() + 1).padStart(2, '0')}`;
  });
  protected readonly heading = computed(() => {
    const n = this.freeCount();
    return n
      ? {
          main: `${n} salle${n > 1 ? 's' : ''} libre${n > 1 ? 's' : ''}`,
          dim: 'pour votre créneau.',
        }
      : { main: 'Aucune salle libre', dim: 'sur ce créneau.' };
  });
  protected readonly filtersLabel = computed(() => {
    const type = this.type();
    const building = this.building();
    return [
      type
        ? { SALLE_COURS: 'COURS', AMPHI: 'AMPHI', LABO: 'LABO', SALLE_REUNION: 'RÉUNION' }[type]
        : '',
      building ? (building === 'AMPHI' ? 'AMPHIS' : `BÂT. ${building}`) : '',
    ]
      .filter(Boolean)
      .join(' · ');
  });

  /** Créneau de même durée le plus proche avec au moins une salle libre. */
  protected readonly suggestion = computed(() => {
    const length = this.end() - this.start();
    const min = this.firstFree();
    for (let d = 1; d < SLOTS; d++) {
      for (const s of [this.start() + d, this.start() - d]) {
        if (s >= min && s >= 0 && s + length <= SLOTS) {
          if (this.pool().some((r) => !overlaps(this.busy().get(r.id), s, s + length))) {
            return { start: s, label: `${slotTime(s)}–${slotTime(s + length)}` };
          }
        }
      }
    }
    return null;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.toastTimer));
  }

  protected search(): void {
    this.tried.set(true);
    if (!this.valid()) {
      return;
    }
    this.tried.set(false);
    this.clearResult();
    this.failed.set(null);
    this.step.set('rooms');
  }

  protected toSlot(): void {
    this.step.set('slot');
  }

  protected moveSlot(slot: number): void {
    const length = Math.min(Math.max(1, this.end() - this.start()), MAX_SLOTS);
    this.start.set(slot);
    this.end.set(Math.min(slot + length, SLOTS));
  }

  protected choose(id: number): void {
    this.choice.set(id);
    this.clearResult();
  }

  protected cancel(): void {
    this.choice.set(null);
    this.clearResult();
  }

  protected restart(): void {
    this.cancel();
    this.failed.set(null);
    this.step.set('slot');
  }

  protected retry(): void {
    this.retries.update((n) => n + 1);
  }

  protected confirm(form: Confirmation): void {
    const room = this.selected();
    if (!room || this.sending()) {
      return;
    }
    this.sending.set(true);
    this.error.set(null);
    this.bookingsApi
      .book({
        roomId: room.id,
        date: isoDate(this.day()),
        start: slotTime(this.start()),
        end: slotTime(this.end()),
        attendees: form.attendees,
        purpose: form.purpose,
      })
      .subscribe({
        next: (booking) => {
          this.sending.set(false);
          this.booked.set(booking);
          this.result.set('ok');
          this.refreshes.update((n) => n + 1);
          this.showToast(
            `Réservation confirmée · ${room.code} · ${longDay(this.day())}, ${this.timeLabel()}`,
          );
        },
        error: (error: unknown) => {
          this.sending.set(false);
          const outcome = outcomeOf(error);
          switch (outcome.kind) {
            case 'taken':
            case 'gone':
              this.failed.set(room.id);
              this.result.set(outcome.kind);
              this.refreshes.update((n) => n + 1);
              break;
            case 'limit':
              this.result.set('limit');
              break;
            case 'invalid':
              this.error.set(outcome.message);
              break;
            default:
              this.error.set(
                'Le service de réservation ne répond pas. Réessayez dans quelques instants.',
              );
          }
        },
      });
  }

  private clearResult(): void {
    this.result.set(null);
    this.booked.set(null);
    this.error.set(null);
  }

  private showToast(message: string): void {
    clearTimeout(this.toastTimer);
    this.toast.set(message);
    this.toastTimer = setTimeout(() => this.toast.set(null), 3500);
  }
}
