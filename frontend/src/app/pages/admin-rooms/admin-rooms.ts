import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, ElementRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { EMPTY, Observable, catchError, expand, map, of, reduce, startWith, switchMap } from 'rxjs';

import {
  BUILDINGS,
  EQUIPMENT_LABELS,
  ROOM_TYPES,
  Room,
  RoomType,
  Rooms,
  problemLabel,
} from '../../core/rooms';
import { EquipmentIcon } from '../rooms/equipment-icon';
import { ADMIN_TYPES } from './admin-types';
import { RoomForm } from './room-form';

export const ADMIN_PAGE_SIZE = 100;
const TOAST_MS = 3500;

type State = { kind: 'loading' } | { kind: 'ready'; rooms: Room[] } | { kind: 'error' };
type Status = 'actives' | 'desactivees' | 'toutes';
type Menu = 'building' | 'type' | null;

/** Panneau ouvert : création (room = null) ou modification. */
interface Panel {
  room: Room | null;
}

/** « BÂT. A · ÉTAGE 2 » (« RDC » au rez-de-chaussée). */
export function adminLocation(room: Room): string {
  const building = room.building === 'AMPHI' ? 'AMPHIS' : `BÂT. ${room.building}`;
  return `${building} · ${room.floor ? 'ÉTAGE ' + room.floor : 'RDC'}`;
}

/** Catalogue complet pour l'administration : création, modification, désactivation et réactivation. */
@Component({
  selector: 'app-admin-rooms',
  imports: [NgTemplateOutlet, RouterLink, EquipmentIcon, RoomForm],
  templateUrl: './admin-rooms.html',
  styleUrl: './admin-rooms.css',
  host: {
    '(document:click)': 'closeOnOutsideClick($event)',
    '(document:keydown.escape)': 'menu.set(null)',
  },
})
export class AdminRooms {
  private readonly api = inject(Rooms);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly destroyRef = inject(DestroyRef);
  private toastTimer: ReturnType<typeof setTimeout> | undefined;

  private readonly reloads = signal(0);
  protected readonly state = signal<State>({ kind: 'loading' });

  protected readonly q = signal('');
  protected readonly building = signal<string | null>(null);
  protected readonly type = signal<RoomType | null>(null);
  protected readonly status = signal<Status>('toutes');
  protected readonly menu = signal<Menu>(null);

  protected readonly panel = signal<Panel | null>(null);
  protected readonly confirming = signal<Room | null>(null);
  protected readonly busyId = signal<number | null>(null);
  protected readonly toast = signal<string | null>(null);

  protected readonly types = ADMIN_TYPES;
  protected readonly typeKeys = Object.keys(ADMIN_TYPES) as RoomType[];
  protected readonly buildings = BUILDINGS;
  protected readonly location = adminLocation;
  protected readonly problemLabel = problemLabel;
  protected readonly statusOptions: [Status, string][] = [
    ['actives', 'Actives'],
    ['desactivees', 'Désactivées'],
    ['toutes', 'Toutes'],
  ];

  protected readonly all = computed(() => {
    const state = this.state();
    return state.kind === 'ready' ? state.rooms : [];
  });
  protected readonly rows = computed(() => {
    const q = this.q().trim().toLowerCase();
    return this.all().filter(
      (room) =>
        (!q || `${room.code} ${room.name}`.toLowerCase().includes(q)) &&
        (!this.building() || room.building === this.building()) &&
        (!this.type() || room.type === this.type()) &&
        (this.status() === 'toutes' || room.active === (this.status() === 'actives')),
    );
  });
  protected readonly inactive = computed(() => this.all().filter((room) => !room.active).length);
  protected readonly withProblems = computed(
    () => this.all().filter((room) => room.openIncidents > 0).length,
  );
  protected readonly buildingLabel = computed(() => {
    const building = this.building();
    if (!building) {
      return 'Tous';
    }
    return building === 'AMPHI' ? 'Amphis' : `Bât. ${building}`;
  });

  constructor() {
    toObservable(this.reloads)
      .pipe(
        switchMap(() =>
          this.loadAll().pipe(
            map((rooms): State => ({ kind: 'ready', rooms })),
            catchError(() => of<State>({ kind: 'error' })),
            startWith<State>({ kind: 'loading' }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((state) => this.state.set(state));
    this.destroyRef.onDestroy(() => clearTimeout(this.toastTimer));
  }

  protected countBuilding(building: string | null): number {
    return this.all().filter((room) => !building || room.building === building).length;
  }

  protected countType(type: RoomType | null): number {
    return this.all().filter((room) => !type || room.type === type).length;
  }

  protected equipmentAria(room: Room): string {
    return room.equipment.map((item) => EQUIPMENT_LABELS[item]).join(', ');
  }

  protected toggleMenu(menu: Exclude<Menu, null>): void {
    this.menu.update((open) => (open === menu ? null : menu));
  }

  protected pickBuilding(building: string | null): void {
    this.building.set(building);
    this.menu.set(null);
  }

  protected pickType(type: RoomType | null): void {
    this.type.set(type);
    this.menu.set(null);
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
    this.show(created ? `Salle créée · ${room.code}` : `Salle mise à jour · ${room.code}`);
    this.retry();
  }

  protected confirmDeactivation(): void {
    const room = this.confirming();
    this.confirming.set(null);
    if (room) {
      this.setActive(room, false);
    }
  }

  protected reactivate(room: Room): void {
    this.setActive(room, true);
  }

  protected closeOnOutsideClick(event: MouseEvent): void {
    const target = event.target as Node | null;
    const filters = this.host.nativeElement.querySelector('.filters');
    if (!target || !filters?.contains(target)) {
      this.menu.set(null);
    }
  }

  private setActive(room: Room, active: boolean): void {
    this.busyId.set(room.id);
    this.api.setActive(room.id, active).subscribe({
      next: () => {
        this.busyId.set(null);
        this.show(
          active
            ? `Salle réactivée · ${room.code}`
            : 'Salle désactivée — les réservations concernées sont annulées.',
        );
        this.retry();
      },
      error: () => {
        this.busyId.set(null);
        this.show('Action impossible. Réessayez dans quelques instants.');
      },
    });
  }

  /** Toutes les pages du catalogue, désactivées comprises. */
  private loadAll(): Observable<Room[]> {
    const search = { q: '', building: null, type: null, active: null };
    return this.api.listAll(search, 0, ADMIN_PAGE_SIZE).pipe(
      expand((page) =>
        page.page + 1 < page.totalPages
          ? this.api.listAll(search, page.page + 1, ADMIN_PAGE_SIZE)
          : EMPTY,
      ),
      reduce((rooms: Room[], page) => rooms.concat(page.items), []),
    );
  }

  private show(message: string): void {
    clearTimeout(this.toastTimer);
    this.toast.set(message);
    this.toastTimer = setTimeout(() => this.toast.set(null), TOAST_MS);
  }
}
