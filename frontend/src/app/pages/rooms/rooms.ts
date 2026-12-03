import { Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';

import {
  BUILDINGS,
  EQUIPMENT,
  EQUIPMENT_LABELS,
  Equipment,
  ROOM_TYPES,
  Room,
  RoomPage,
  RoomSearch,
  RoomType,
  Rooms as RoomsApi,
  location,
  problemLabel,
} from '../../core/rooms';
import { EquipmentIcon } from './equipment-icon';
import { MAX_CAPACITY, RoomFilters } from './room-filters';

export const PAGE_SIZE = 10;

/** Paramètres d'URL de la recherche ; une valeur inconnue est ignorée. */
export interface SearchParams {
  batiment?: string;
  type?: string;
  capacite?: string;
  equipements?: string;
  sansProbleme?: string;
}

export function searchFromParams(params: SearchParams): RoomSearch {
  const building = params.batiment?.toUpperCase() ?? '';
  const type = params.type?.toUpperCase() ?? '';
  const capacity = Number.parseInt(params.capacite ?? '', 10);
  const wanted = (params.equipements ?? '').toUpperCase().split(',');
  return {
    building: BUILDINGS.some((b) => b.value === building) ? building : null,
    type: type in ROOM_TYPES ? (type as RoomType) : null,
    minCapacity: Number.isFinite(capacity) ? Math.min(Math.max(capacity, 0), MAX_CAPACITY) : 0,
    equipment: EQUIPMENT.filter((item: Equipment) => wanted.includes(item)),
    withoutProblems: params.sansProbleme === 'oui',
  };
}

export function paramsFromSearch(search: RoomSearch): Record<string, string | null> {
  return {
    batiment: search.building,
    type: search.type,
    capacite: search.minCapacity > 0 ? String(search.minCapacity) : null,
    equipements: search.equipment.length ? search.equipment.join(',') : null,
    sansProbleme: search.withoutProblems ? 'oui' : null,
  };
}

type State = { kind: 'loading' } | { kind: 'ready'; page: RoomPage } | { kind: 'error' };

/** Catalogue des salles actives, triées par code ; la recherche et la page sont dans l'URL. */
@Component({
  selector: 'app-rooms',
  imports: [RouterLink, EquipmentIcon, RoomFilters],
  templateUrl: './rooms.html',
  styleUrl: './rooms.css',
})
export class Rooms {
  private readonly api = inject(RoomsApi);
  private readonly router = inject(Router);

  /** Paramètre d'URL « page », compté à partir de 1. */
  readonly page = input<string>();
  readonly batiment = input<string>();
  readonly type = input<string>();
  readonly capacite = input<string>();
  readonly equipements = input<string>();
  readonly sansProbleme = input<string>();

  protected readonly search = computed(() =>
    searchFromParams({
      batiment: this.batiment(),
      type: this.type(),
      capacite: this.capacite(),
      equipements: this.equipements(),
      sansProbleme: this.sansProbleme(),
    }),
  );
  protected readonly filtered = computed(() => {
    const search = this.search();
    return (
      !!search.building ||
      !!search.type ||
      search.minCapacity > 0 ||
      search.equipment.length > 0 ||
      search.withoutProblems
    );
  });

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
    toObservable(
      computed(() => ({ search: this.search(), page: this.pageIndex(), reload: this.reloads() })),
    )
      .pipe(
        switchMap(({ search, page }) =>
          this.api.list(search, page, PAGE_SIZE).pipe(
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
    this.router.navigate([], {
      queryParams: { page: index > 0 ? index + 1 : null },
      queryParamsHandling: 'merge',
    });
  }

  /** Nouvelle recherche : retour à la première page. */
  protected applySearch(search: RoomSearch): void {
    this.openId.set(null);
    this.router.navigate([], { queryParams: { ...paramsFromSearch(search), page: null } });
  }

  protected clearSearch(): void {
    this.applySearch(searchFromParams({}));
  }

  protected retry(): void {
    this.reloads.update((count) => count + 1);
  }
}
