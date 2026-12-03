import { NgTemplateOutlet } from '@angular/common';
import { Component, ElementRef, computed, inject, input, output, signal } from '@angular/core';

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
  aria: string;
  without: RoomSearch;
}

const BUILDING_OPTIONS = [
  { value: null, short: '∗', label: 'Tous', desc: 'Tout le campus' },
  ...BUILDINGS.map((b) => ({
    value: b.value as string | null,
    short: b.value === 'AMPHI' ? 'AM' : b.value,
    label: b.label,
    desc: b.value === 'AMPHI' ? 'Grands effectifs' : `Salles du bâtiment ${b.value}`,
  })),
];

const TYPE_OPTIONS: { value: RoomType | null; label: string; desc: string }[] = [
  { value: null, label: 'Tous les types', desc: 'Toutes les salles' },
  { value: 'SALLE_COURS', label: ROOM_TYPES.SALLE_COURS, desc: 'Cours et TD, tableau' },
  { value: 'AMPHI', label: ROOM_TYPES.AMPHI, desc: 'Plus de 150 places' },
  { value: 'LABO', label: ROOM_TYPES.LABO, desc: 'Informatique, électronique' },
  { value: 'SALLE_REUNION', label: ROOM_TYPES.SALLE_REUNION, desc: 'Petits groupes, visio' },
];

/**
 * Barre de filtres : chaque choix relance la recherche ; « Rechercher » ferme les menus.
 * Sous la barre, les puces des filtres actifs et le nombre de résultats.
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
  /** Salles actives par bâtiment, « tous » compris. */
  readonly counts = input<Record<string, number>>({});
  /** Nombre de résultats ; null pendant le chargement. */
  readonly resultCount = input<number | null>(null);
  readonly search = output<RoomSearch>();

  protected readonly menu = signal<Menu>(null);

  protected readonly buildingOptions = BUILDING_OPTIONS;
  protected readonly typeOptions = TYPE_OPTIONS;
  protected readonly equipment = EQUIPMENT;
  protected readonly equipmentLabels = EQUIPMENT_LABELS;

  protected readonly buildingLabel = computed(
    () => BUILDING_OPTIONS.find((o) => o.value === this.value().building)?.label ?? 'Tous',
  );
  protected readonly typeLabel = computed(() => {
    const type = this.value().type;
    return type ? ROOM_TYPES[type] : 'Tous';
  });
  protected readonly capacityLabel = computed(() => {
    const min = this.value().minCapacity;
    return min > 0 ? `${min} pl.` : 'Toutes';
  });
  protected readonly equipmentLabel = computed(() => {
    const selected = this.value().equipment;
    if (selected.length === 0) {
      return 'Tous';
    }
    return selected.length === 1 ? EQUIPMENT_LABELS[selected[0]] : `${selected.length} choisis`;
  });

  protected readonly chips = computed(() => chipsFor(this.value()));

  protected count(building: string | null): number {
    return this.counts()[building ?? 'tous'] ?? 0;
  }

  protected toggleMenu(menu: Exclude<Menu, null>): void {
    this.menu.update((open) => (open === menu ? null : menu));
  }

  protected pickBuilding(building: string | null): void {
    this.menu.set(null);
    this.apply({ building });
  }

  protected pickType(type: RoomType | null): void {
    this.menu.set(null);
    this.apply({ type });
  }

  protected toggleEquipment(item: Equipment): void {
    const selected = this.value().equipment;
    this.apply({
      equipment: selected.includes(item)
        ? selected.filter((other) => other !== item)
        : EQUIPMENT.filter((other) => other === item || selected.includes(other)),
    });
  }

  protected changeCapacity(step: number): void {
    const next = this.value().minCapacity + step * CAPACITY_STEP;
    this.apply({ minCapacity: Math.min(MAX_CAPACITY, Math.max(0, next)) });
  }

  protected toggleWithoutProblems(): void {
    this.apply({ withoutProblems: !this.value().withoutProblems });
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.menu.set(null);
  }

  protected remove(chip: Chip): void {
    this.search.emit(chip.without);
  }

  protected clear(): void {
    this.menu.set(null);
    this.search.emit(NO_SEARCH);
  }

  protected closeOnOutsideClick(event: MouseEvent): void {
    const target = event.target as Node | null;
    const bar = this.host.nativeElement.querySelector('form');
    if (!target || !bar?.contains(target)) {
      this.menu.set(null);
    }
  }

  private apply(change: Partial<RoomSearch>): void {
    this.search.emit({ ...this.value(), ...change });
  }
}

function chipsFor(search: RoomSearch): Chip[] {
  const chips: Chip[] = [];
  const chip = (label: string, without: RoomSearch, aria = `Retirer le filtre ${label}`) =>
    chips.push({ label, aria, without });
  if (search.building) {
    const label = BUILDINGS.find((b) => b.value === search.building)?.label ?? search.building;
    chip(label, { ...search, building: null });
  }
  if (search.type) {
    chip(ROOM_TYPES[search.type], { ...search, type: null });
  }
  if (search.minCapacity > 0) {
    chip(
      `${search.minCapacity} places min.`,
      { ...search, minCapacity: 0 },
      'Retirer la capacité minimale',
    );
  }
  for (const item of search.equipment) {
    chip(EQUIPMENT_LABELS[item], {
      ...search,
      equipment: search.equipment.filter((other) => other !== item),
    });
  }
  if (search.withoutProblems) {
    chip(
      'Sans problème signalé',
      { ...search, withoutProblems: false },
      'Retirer le filtre sans problème',
    );
  }
  return chips;
}
