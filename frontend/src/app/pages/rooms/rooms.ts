import { Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';

import {
  BUILDINGS,
  EQUIPMENT,
  Equipment,
  NO_SEARCH,
  ROOM_TYPES,
  RoomPage,
  RoomSearch,
  RoomType,
  Rooms as RoomsApi,
} from '../../core/rooms';
import { RoomCard } from './room-card';
import { MAX_CAPACITY, RoomFilters } from './room-filters';
import { RoomRow } from './room-row';

export const PAGE_SIZE = 9;

/** Le catalogue complet tient en une page : il sert aux compteurs (bâtiments, amphis). */
export const CATALOGUE_SIZE = 100;

export type View = 'grille' | 'liste';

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

/** Catalogue des salles actives, triées par code ; la recherche, la vue et la page sont dans l'URL. */
@Component({
  selector: 'app-rooms',
  imports: [RoomCard, RoomRow, RoomFilters],
  templateUrl: './rooms.html',
  styleUrl: './rooms.css',
})
export class Rooms {
  private readonly api = inject(RoomsApi);
  private readonly router = inject(Router);

  /** Paramètre d'URL « page », compté à partir de 1. */
  readonly page = input<string>();
  readonly vue = input<string>();
  readonly batiment = input<string>();
  readonly type = input<string>();
  readonly capacite = input<string>();
  readonly equipements = input<string>();
  readonly sansProbleme = input<string>();

  protected readonly view = computed<View>(() => (this.vue() === 'liste' ? 'liste' : 'grille'));

  protected readonly search = computed(() =>
    searchFromParams({
      batiment: this.batiment(),
      type: this.type(),
      capacite: this.capacite(),
      equipements: this.equipements(),
      sansProbleme: this.sansProbleme(),
    }),
  );

  private readonly reloads = signal(0);
  protected readonly state = signal<State>({ kind: 'loading' });
  protected readonly catalogue = signal<RoomPage | null>(null);
  protected readonly openId = signal<number | null>(null);
  protected readonly skeletons = [1, 2, 3, 4, 5, 6];

  protected readonly pageIndex = computed(() => {
    const value = Number.parseInt(this.page() ?? '', 10);
    return Number.isFinite(value) && value > 1 ? value - 1 : 0;
  });

  protected readonly result = computed(() => {
    const state = this.state();
    return state.kind === 'ready' ? state.page : null;
  });

  protected readonly pages = computed(() => Math.max(this.result()?.totalPages ?? 1, 1));
  protected readonly dots = computed(() => Array.from({ length: this.pages() }, (_, i) => i));

  /** Nombre de salles actives par bâtiment (« tous » compris), pour le menu « Bâtiment ». */
  protected readonly buildingCounts = computed(() => {
    const counts: Record<string, number> = {};
    const rooms = this.catalogue()?.items ?? [];
    counts['tous'] = this.catalogue()?.total ?? 0;
    for (const room of rooms) {
      counts[room.building] = (counts[room.building] ?? 0) + 1;
    }
    return counts;
  });

  /** « dans 3 bâtiments et 2 amphithéâtres » */
  protected readonly campus = computed(() => {
    const rooms = this.catalogue()?.items ?? [];
    const buildings = new Set(rooms.filter((r) => r.building !== 'AMPHI').map((r) => r.building));
    const amphis = rooms.filter((r) => r.type === 'AMPHI').length;
    return {
      buildings: `${buildings.size} bâtiment${buildings.size > 1 ? 's' : ''}`,
      amphis: `${amphis} amphithéâtre${amphis > 1 ? 's' : ''}`,
    };
  });

  constructor() {
    this.api
      .list(NO_SEARCH, 0, CATALOGUE_SIZE)
      .pipe(takeUntilDestroyed())
      .subscribe({ next: (page) => this.catalogue.set(page), error: () => undefined });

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

  protected setOpen(id: number, open: boolean): void {
    this.openId.set(open ? id : null);
  }

  protected setView(view: View): void {
    this.router.navigate([], {
      queryParams: { vue: view === 'liste' ? 'liste' : null },
      queryParamsHandling: 'merge',
    });
  }

  protected goTo(index: number): void {
    this.openId.set(null);
    this.router.navigate([], {
      queryParams: { page: index > 0 ? index + 1 : null },
      queryParamsHandling: 'merge',
    });
  }

  /** Nouvelle recherche : retour à la première page (la vue est conservée). */
  protected applySearch(search: RoomSearch): void {
    this.openId.set(null);
    this.router.navigate([], {
      queryParams: { ...paramsFromSearch(search), page: null },
      queryParamsHandling: 'merge',
    });
  }

  protected clearSearch(): void {
    this.applySearch(NO_SEARCH);
  }

  protected retry(): void {
    this.reloads.update((count) => count + 1);
  }
}
