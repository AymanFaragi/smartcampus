import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, distinctUntilChanged, map, of, startWith, switchMap } from 'rxjs';

import { CATEGORY_LABELS, Incident, Incidents, STATUS_LABELS } from '../../core/api/incidents';

import {
  EQUIPMENT,
  EQUIPMENT_LABELS,
  ROOM_TYPES,
  Room,
  Rooms,
  buildingLabel,
  capacityPercent,
  location,
} from '../../core/api/rooms';
import { SHORT_MONTHS } from '../../shared/dates';
import { Loadable, loadable, valueOf } from '../../shared/loadable';
import { EquipmentIcon } from '../rooms/equipment-icon/equipment-icon';
import { RoomIllustration } from '../rooms/room-illustration/room-illustration';
import { RoomBooking } from './room-booking/room-booking';

type State =
  { kind: 'loading' } | { kind: 'ready'; room: Room } | { kind: 'not-found' } | { kind: 'error' };

@Component({
  selector: 'app-room-detail',
  imports: [RouterLink, EquipmentIcon, RoomIllustration, RoomBooking],
  templateUrl: './room-detail.html',
  styleUrl: './room-detail.css',
})
export class RoomDetail {
  private readonly api = inject(Rooms);
  private readonly incidentsApi = inject(Incidents);

  readonly id = input.required<string>();

  private readonly reloads = signal(0);
  protected readonly state = signal<State>({ kind: 'loading' });

  protected readonly types = ROOM_TYPES;
  protected readonly categories = CATEGORY_LABELS;
  protected readonly statuses = STATUS_LABELS;
  protected readonly location = location;
  protected readonly buildingLabel = buildingLabel;

  protected readonly room = computed(() => {
    const state = this.state();
    return state.kind === 'ready' ? state.room : null;
  });
  protected readonly capacity = computed(() => capacityPercent(this.room()?.capacity ?? 0));
  protected readonly pips = computed(() =>
    [0, 1, 2, 3].map((i) => i < (this.room()?.equipment.length ?? 0)),
  );
  protected readonly equipment = computed(() =>
    EQUIPMENT.map((kind, i) => ({
      kind,
      name: EQUIPMENT_LABELS[kind],
      has: this.room()?.equipment.includes(kind) ?? false,
      delay: 100 + i * 50,
    })),
  );

  /** Signalements en cours de la salle, demandés seulement s'il y en a. */
  protected readonly incidents = toSignal(
    toObservable(this.state).pipe(
      map((state) =>
        state.kind === 'ready' && state.room.openIncidents > 0 ? state.room.id : null,
      ),
      distinctUntilChanged(),
      switchMap((id) =>
        id === null
          ? of<Loadable<Incident[]>>({ kind: 'ready', value: [] })
          : loadable(this.incidentsApi.forRoom(id)),
      ),
    ),
    { initialValue: { kind: 'loading' } as Loadable<Incident[]> },
  );
  protected readonly incidentList = computed(() => valueOf(this.incidents(), []));

  constructor() {
    toObservable(computed(() => ({ id: this.id(), reload: this.reloads() })))
      .pipe(
        switchMap(({ id }) => {
          const roomId = Number(id);
          if (!Number.isSafeInteger(roomId) || roomId <= 0) {
            return of<State>({ kind: 'not-found' });
          }
          return this.api.get(roomId).pipe(
            map((room): State => ({ kind: 'ready', room })),
            catchError((error: unknown) =>
              of<State>(
                error instanceof HttpErrorResponse && error.status === 404
                  ? { kind: 'not-found' }
                  : { kind: 'error' },
              ),
            ),
            startWith<State>({ kind: 'loading' }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((state) => this.state.set(state));
  }

  protected floor(room: Room): string {
    return room.floor === 0 ? 'Rez-de-chaussée' : `Étage ${room.floor}`;
  }

  protected reportedOn(incident: Incident): string {
    const date = new Date(incident.createdAt);
    return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}`;
  }

  protected retry(): void {
    this.reloads.update((count) => count + 1);
  }
}
