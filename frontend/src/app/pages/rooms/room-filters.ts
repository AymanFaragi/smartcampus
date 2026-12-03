import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';

import {
  BUILDINGS,
  EQUIPMENT,
  EQUIPMENT_LABELS,
  Equipment,
  NO_SEARCH,
  ROOM_TYPES,
  RoomSearch,
  RoomType,
} from '../../core/rooms';
import { EquipmentIcon } from './equipment-icon';

export const CAPACITY_STEP = 10;
export const MAX_CAPACITY = 300;

type Menu = 'building' | 'type' | 'equipment' | null;

interface Chip {
  label: string;
  without: RoomSearch;
}

/**
 * Barre de filtres : les choix restent en brouillon jusqu'à « Rechercher ».
 * Les puces sous la barre montrent la recherche appliquée et se retirent une à une.
 */
@Component({
  selector: 'app-room-filters',
  imports: [NgTemplateOutlet, EquipmentIcon],
  templateUrl: './room-filters.html',
  styleUrl: './room-filters.css',
  host: {
    '(document:click)': 'closeOnOutsideClick($event)',
    '(document:keydown.escape)': 'menu.set(null)',
  },
})
export class RoomFilters {
  private readonly host = inject(ElementRef<HTMLElement>);

  /** Recherche appliquée (celle de l'URL). */
  readonly value = input.required<RoomSearch>();
  readonly search = output<RoomSearch>();

  protected readonly draft = linkedSignal(() => this.value());
  protected readonly menu = signal<Menu>(null);

  protected readonly buildings = BUILDINGS;
  protected readonly types = Object.entries(ROOM_TYPES) as [RoomType, string][];
  protected readonly equipment = EQUIPMENT;
  protected readonly equipmentLabels = EQUIPMENT_LABELS;

  protected readonly buildingLabel = computed(() => buildingLabel(this.draft().building) ?? 'Tous');
  protected readonly typeLabel = computed(() => {
    const type = this.draft().type;
    return type ? ROOM_TYPES[type] : 'Tous';
  });
  protected readonly capacityLabel = computed(() => {
    const min = this.draft().minCapacity;
    return min > 0 ? `≥ ${min}` : 'Toutes';
  });
  protected readonly equipmentLabel = computed(() => {
    const selected = this.draft().equipment;
    if (selected.length === 0) {
      return 'Tous';
    }
    return selected.length === 1 ? EQUIPMENT_LABELS[selected[0]] : `${selected.length} choisis`;
  });

  protected readonly chips = computed(() => chipsFor(this.value()));

  protected toggleMenu(menu: Exclude<Menu, null>): void {
    this.menu.update((open) => (open === menu ? null : menu));
  }

  protected pickBuilding(building: string | null): void {
    this.draft.update((search) => ({ ...search, building }));
    this.menu.set(null);
  }

  protected pickType(type: RoomType | null): void {
    this.draft.update((search) => ({ ...search, type }));
    this.menu.set(null);
  }

  protected toggleEquipment(item: Equipment): void {
    this.draft.update((search) => ({
      ...search,
      equipment: search.equipment.includes(item)
        ? search.equipment.filter((other) => other !== item)
        : EQUIPMENT.filter((other) => other === item || search.equipment.includes(other)),
    }));
  }

  protected changeCapacity(step: number): void {
    this.draft.update((search) => ({
      ...search,
      minCapacity: Math.min(MAX_CAPACITY, Math.max(0, search.minCapacity + step * CAPACITY_STEP)),
    }));
  }

  protected toggleWithoutProblems(): void {
    this.draft.update((search) => ({ ...search, withoutProblems: !search.withoutProblems }));
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.menu.set(null);
    this.search.emit(this.draft());
  }

  protected remove(chip: Chip): void {
    this.search.emit(chip.without);
  }

  protected clear(): void {
    this.search.emit(NO_SEARCH);
  }

  protected closeOnOutsideClick(event: MouseEvent): void {
    const target = event.target as Node | null;
    const bar = this.host.nativeElement.querySelector('form');
    if (!target || !bar?.contains(target)) {
      this.menu.set(null);
    }
  }
}

function buildingLabel(value: string | null): string | null {
  return BUILDINGS.find((building) => building.value === value)?.label ?? null;
}

function chipsFor(search: RoomSearch): Chip[] {
  const chips: Chip[] = [];
  if (search.building) {
    chips.push({
      label: buildingLabel(search.building) ?? search.building,
      without: { ...search, building: null },
    });
  }
  if (search.type) {
    chips.push({ label: ROOM_TYPES[search.type], without: { ...search, type: null } });
  }
  if (search.minCapacity > 0) {
    chips.push({
      label: `≥ ${search.minCapacity} places`,
      without: { ...search, minCapacity: 0 },
    });
  }
  for (const item of search.equipment) {
    chips.push({
      label: EQUIPMENT_LABELS[item],
      without: { ...search, equipment: search.equipment.filter((other) => other !== item) },
    });
  }
  if (search.withoutProblems) {
    chips.push({ label: 'Sans problème signalé', without: { ...search, withoutProblems: false } });
  }
  return chips;
}
