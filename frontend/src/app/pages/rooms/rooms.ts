import { Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';

import {
  EQUIPMENT,
  EQUIPMENT_LABELS,
  ROOM_TYPES,
  Room,
  RoomPage,
  Rooms as RoomsApi,
  location,
  problemLabel,
} from '../../core/rooms';
import { EquipmentIcon } from './equipment-icon';

export const PAGE_SIZE = 10;

type State = { kind: 'loading' } | { kind: 'ready'; page: RoomPage } | { kind: 'error' };

/** Catalogue des salles actives, triées par code, page par page (?page=2). */
@Component({
  selector: 'app-rooms',
  imports: [RouterLink, EquipmentIcon],
  templateUrl: './rooms.html',
  styleUrl: './rooms.css',
})
export class Rooms {
  private readonly api = inject(RoomsApi);
  private readonly router = inject(Router);

  /** Paramètre d'URL « page », compté à partir de 1. */
  readonly page = input<string>();

  private readonly reloads = signal(0);
  protected readonly state = signal<State>({ kind: 'loading' });
  protected readonly openId = signal<number | null>(null);

  protected readonly equipment = EQUIPMENT;
  protected readonly equipmentLabels = EQUIPMENT_LABELS;
  protected readonly types = ROOM_TYPES;
  protected readonly location = location;
  protected readonly problemLabel = problemLabel;
  protected readonly skeletons = [0, 1, 2, 3, 4];

  protected readonly pageIndex = computed(() => {
    const value = Number.parseInt(this.page() ?? '', 10);
    return Number.isFinite(value) && value > 1 ? value - 1 : 0;
  });

  protected readonly result = computed(() => {
    const state = this.state();
    return state.kind === 'ready' ? state.page : null;
  });

  protected readonly pages = computed(() => Math.max(this.result()?.totalPages ?? 1, 1));

  constructor() {
    toObservable(computed(() => ({ page: this.pageIndex(), reload: this.reloads() })))
      .pipe(
        switchMap(({ page }) =>
          this.api.list(page, PAGE_SIZE).pipe(
            map((result): State => ({ kind: 'ready', page: result })),
            catchError(() => of<State>({ kind: 'error' })),
            startWith<State>({ kind: 'loading' }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((state) => this.state.set(state));
  }

  protected index(position: number): string {
    return String(this.pageIndex() * PAGE_SIZE + position + 1).padStart(2, '0');
  }

  protected capacityPercent(room: Room): number {
    return Math.min(100, Math.round((room.capacity / 250) * 100));
  }

  protected equipmentList(room: Room): string {
    return room.equipment.length
      ? room.equipment.map((item) => EQUIPMENT_LABELS[item]).join(', ')
      : 'Aucun équipement';
  }

  protected toggle(room: Room): void {
    this.openId.update((id) => (id === room.id ? null : room.id));
  }

  protected goTo(index: number): void {
    this.openId.set(null);
    this.router.navigate([], { queryParams: { page: index > 0 ? index + 1 : null } });
  }

  protected retry(): void {
    this.reloads.update((count) => count + 1);
  }
}
