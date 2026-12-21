import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  ElementRef,
  computed,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';

import { BUILDINGS, ROOM_TYPES, Room, RoomType } from '../../../core/api/rooms';
import { LONG_WEEKDAYS, MONTHS, addDays, isoDate, startOfDay } from '../../../shared/dates';
import {
  MAX_PEOPLE,
  MAX_SLOTS,
  SLOTS,
  durationLabel,
  lastDay,
  longDay,
  minSlot,
  slotTime,
} from '../book-logic';

type Menu = 'date' | 'from' | 'to' | 'type' | 'building' | null;

const TYPE_SHORT: Record<RoomType, string> = {
  SALLE_COURS: 'Cours',
  AMPHI: 'Amphi',
  LABO: 'Labo',
  SALLE_REUNION: 'Réunion',
};

@Component({
  selector: 'app-slot-bar',
  imports: [NgTemplateOutlet],
  templateUrl: './slot-bar.html',
  styleUrl: './slot-bar.css',
  host: {
    '(document:click)': 'closeOnOutsideClick($event)',
    '(document:keydown.escape)': 'menu.set(null)',
  },
})
export class SlotBar {
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly now = input.required<Date>();
  readonly rooms = input.required<readonly Room[]>();
  readonly badDay = input(false);
  readonly badDuration = input(false);

  readonly day = model.required<Date>();
  readonly start = model.required<number>();
  readonly end = model.required<number>();
  readonly people = model.required<number>();
  readonly type = model.required<RoomType | null>();
  readonly building = model.required<string | null>();

  readonly search = output<void>();

  protected readonly menu = signal<Menu>(null);
  protected readonly weekdays = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  protected readonly slotTime = slotTime;
  protected readonly maxPeople = MAX_PEOPLE;

  protected readonly dayLabel = computed(() => {
    const label = longDay(this.day());
    return label.charAt(0).toUpperCase() + label.slice(1);
  });

  protected readonly monthLabel = computed(() => {
    const day = this.day();
    return `${MONTHS[day.getMonth()].toUpperCase()} ${day.getFullYear()}`;
  });

  protected readonly lastLabel = computed(() => {
    const last = lastDay(this.now());
    return `JUSQU'AU ${String(last.getDate()).padStart(2, '0')}/${String(last.getMonth() + 1).padStart(2, '0')}`;
  });

  protected readonly calendar = computed(() => {
    const now = this.now();
    const today = startOfDay(now);
    const monday = addDays(today, -((today.getDay() + 6) % 7));
    const selected = isoDate(this.day());
    return Array.from({ length: 35 }, (_, i) => {
      const date = addDays(monday, i);
      const sunday = date.getDay() === 0;
      const off = sunday || date < today || date > lastDay(now) || minSlot(date, now) >= SLOTS;
      return {
        date,
        n: date.getDate(),
        off,
        sunday,
        today: date.getTime() === today.getTime(),
        selected: isoDate(date) === selected,
        aria: `${LONG_WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}${sunday ? ', fermé' : ''}`,
      };
    });
  });

  protected readonly starts = computed(() => {
    const min = minSlot(this.day(), this.now());
    return Array.from({ length: SLOTS }, (_, slot) => ({
      slot,
      label: slotTime(slot),
      half: slot % 2 === 1,
      off: slot < min,
    }));
  });

  protected readonly ends = computed(() => {
    const start = this.start();
    const options = [];
    for (let end = start + 1; end <= Math.min(start + MAX_SLOTS, SLOTS); end++) {
      options.push({
        slot: end,
        label: slotTime(end),
        duration: durationLabel(end - start),
        percent: Math.round(((end - start) / MAX_SLOTS) * 100),
      });
    }
    return options;
  });

  protected readonly typeOptions = computed(() => [
    { value: null, label: 'Tous', count: this.rooms().length },
    ...(Object.keys(ROOM_TYPES) as RoomType[]).map((value) => ({
      value,
      label: ROOM_TYPES[value],
      count: this.rooms().filter((r) => r.type === value).length,
    })),
  ]);

  protected readonly buildingOptions = computed(() => [
    { value: null, label: 'Tous', count: this.rooms().length },
    ...BUILDINGS.map((b) => ({
      value: b.value,
      label: b.label,
      count: this.rooms().filter((r) => r.building === b.value).length,
    })),
  ]);

  protected readonly typeLabel = computed(() => {
    const type = this.type();
    return type ? TYPE_SHORT[type] : 'Tous';
  });

  protected readonly buildingLabel = computed(() => {
    const building = this.building();
    if (!building) {
      return 'Tous';
    }
    return building === 'AMPHI' ? 'Amphis' : `Bât. ${building}`;
  });

  protected toggle(menu: Exclude<Menu, null>): void {
    this.menu.update((open) => (open === menu ? null : menu));
  }

  protected pickDay(date: Date): void {
    this.day.set(date);
    const min = minSlot(date, this.now());
    if (this.start() < min) {
      this.pickStart(Math.min(min, SLOTS - 1));
    }
    this.menu.set(null);
  }

  protected pickStart(slot: number): void {
    const length = Math.min(Math.max(1, this.end() - this.start()), MAX_SLOTS);
    this.start.set(slot);
    this.end.set(Math.min(slot + length, SLOTS));
    this.menu.set(null);
  }

  protected pickEnd(slot: number): void {
    this.end.set(slot);
    this.menu.set(null);
  }

  protected pickType(type: RoomType | null): void {
    this.type.set(type);
    this.menu.set(null);
  }

  protected pickBuilding(building: string | null): void {
    this.building.set(building);
    this.menu.set(null);
  }

  protected changePeople(delta: number): void {
    this.people.update((n) => Math.min(MAX_PEOPLE, Math.max(1, n + delta)));
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.menu.set(null);
    this.search.emit();
  }

  protected closeOnOutsideClick(event: MouseEvent): void {
    const target = event.target as Node | null;
    if (!target || !this.host.nativeElement.contains(target)) {
      this.menu.set(null);
    }
  }
}
