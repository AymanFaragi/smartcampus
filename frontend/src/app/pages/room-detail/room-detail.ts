import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';

import {
  EQUIPMENT,
  EQUIPMENT_LABELS,
  ROOM_TYPES,
  Room,
  Rooms,
  buildingLabel,
  capacityPercent,
  location,
} from '../../core/rooms';
import { EquipmentIcon } from '../rooms/equipment-icon';
import { RoomIllustration } from '../rooms/room-illustration';
import { RoomBooking } from './room-booking';

type State =
  { kind: 'loading' } | { kind: 'ready'; room: Room } | { kind: 'not-found' } | { kind: 'error' };

/** Détail d'une salle ; une salle inconnue ou désactivée (hors administration) donne la page 404. */
@Component({
  selector: 'app-room-detail',
  imports: [RouterLink, EquipmentIcon, RoomIllustration, RoomBooking],
  templateUrl: './room-detail.html',
  styleUrl: './room-detail.css',
})
export class RoomDetail {
  private readonly api = inject(Rooms);

  /** Paramètre de route « :id ». */
  readonly id = input.required<string>();

  private readonly reloads = signal(0);
  protected readonly state = signal<State>({ kind: 'loading' });

  protected readonly types = ROOM_TYPES;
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

  protected retry(): void {
    this.reloads.update((count) => count + 1);
  }
}
