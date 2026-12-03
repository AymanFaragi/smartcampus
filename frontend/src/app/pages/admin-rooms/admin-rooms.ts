import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';

import {
  AdminSearch,
  BUILDINGS,
  ROOM_TYPES,
  Room,
  RoomPage,
  RoomType,
  Rooms,
  location,
} from '../../core/rooms';
import { RoomForm } from './room-form';

export const ADMIN_PAGE_SIZE = 20;
const TOAST_MS = 4000;

type State = { kind: 'loading' } | { kind: 'ready'; page: RoomPage } | { kind: 'error' };

/** Panneau ouvert : création (room = null) ou modification. */
interface Panel {
  room: Room | null;
}

/** Catalogue complet pour l'administration : création, modification, désactivation et réactivation. */
@Component({
  selector: 'app-admin-rooms',
  imports: [RouterLink, RoomForm],
  templateUrl: './admin-rooms.html',
  styleUrl: './admin-rooms.css',
})
export class AdminRooms {
  private readonly api = inject(Rooms);
  private readonly destroyRef = inject(DestroyRef);
  private toastTimer: ReturnType<typeof setTimeout> | undefined;

  protected readonly search = signal<AdminSearch>({
    q: '',
    building: null,
    type: null,
    active: null,
  });
  protected readonly pageIndex = signal(0);
  private readonly reloads = signal(0);
  protected readonly state = signal<State>({ kind: 'loading' });

  protected readonly panel = signal<Panel | null>(null);
  protected readonly confirming = signal<Room | null>(null);
  protected readonly busyId = signal<number | null>(null);
  protected readonly toast = signal<string | null>(null);

  protected readonly buildings = BUILDINGS;
  protected readonly types = Object.entries(ROOM_TYPES) as [RoomType, string][];
  protected readonly typeLabels = ROOM_TYPES;
  protected readonly location = location;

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
          this.api.listAll(search, page, ADMIN_PAGE_SIZE).pipe(
            map((result): State => ({ kind: 'ready', page: result })),
            catchError(() => of<State>({ kind: 'error' })),
            startWith<State>({ kind: 'loading' }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((state) => this.state.set(state));
    this.destroyRef.onDestroy(() => clearTimeout(this.toastTimer));
  }

  protected find(event: Event, q: string): void {
    event.preventDefault();
    this.update({ q });
  }

  protected filterBuilding(value: string): void {
    this.update({ building: value || null });
  }

  protected filterType(value: string): void {
    this.update({ type: (value || null) as RoomType | null });
  }

  protected filterStatus(value: string): void {
    this.update({ active: value === '' ? null : value === 'active' });
  }

  protected goTo(index: number): void {
    this.pageIndex.set(index);
  }

  protected retry(): void {
    this.reloads.update((count) => count + 1);
  }

  protected create(): void {
    this.panel.set({ room: null });
  }

  protected edit(room: Room): void {
    this.panel.set({ room });
  }

  protected closePanel(): void {
    this.panel.set(null);
  }

  protected saved(room: Room, created: boolean): void {
    this.panel.set(null);
    this.show(created ? `Salle ${room.code} créée` : `Salle ${room.code} modifiée`);
    this.retry();
  }

  /** Désactiver demande une confirmation (les réservations à venir sont annulées) ; réactiver non. */
  protected toggleStatus(room: Room): void {
    if (room.active) {
      this.confirming.set(room);
    } else {
      this.setActive(room, true);
    }
  }

  protected confirmDeactivation(): void {
    const room = this.confirming();
    this.confirming.set(null);
    if (room) {
      this.setActive(room, false);
    }
  }

  private setActive(room: Room, active: boolean): void {
    this.busyId.set(room.id);
    this.api.setActive(room.id, active).subscribe({
      next: () => {
        this.busyId.set(null);
        this.show(active ? `Salle ${room.code} réactivée` : `Salle ${room.code} désactivée`);
        this.retry();
      },
      error: () => {
        this.busyId.set(null);
        this.show('Action impossible. Réessayez dans quelques instants.');
      },
    });
  }

  private update(change: Partial<AdminSearch>): void {
    this.pageIndex.set(0);
    this.search.update((search) => ({ ...search, ...change }));
  }

  private show(message: string): void {
    clearTimeout(this.toastTimer);
    this.toast.set(message);
    this.toastTimer = setTimeout(() => this.toast.set(null), TOAST_MS);
  }
}
