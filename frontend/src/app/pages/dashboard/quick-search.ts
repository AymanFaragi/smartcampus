import {
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';

import { slotTime } from '../room-detail/room-booking';
import { LONG_WEEKDAYS, MONTHS, WEEKDAYS, addDays, isoDate, startOfDay } from './dates';

/** Demi-heures de 08:00 (0) à 19:30 (23) ; une réservation dure de 30 min à 4 h. */
const SLOTS = 24;
const MAX_SLOTS = 8;
const DAYS_AHEAD = 30;
const CAPACITY_STEP = 5;
const MAX_CAPACITY = 300;

type Menu = 'date' | 'from' | 'to' | null;

/** Premier créneau encore réservable aujourd'hui (SLOTS si la journée est passée). */
export function firstSlot(now: Date): number {
  const minutes = now.getHours() * 60 + now.getMinutes() - 8 * 60;
  return Math.max(0, Math.ceil(minutes / 30));
}

/** Jour proposé par défaut : aujourd'hui s'il reste un créneau, sinon le prochain jour ouvert. */
export function defaultDay(now: Date): Date {
  let day = startOfDay(now);
  if (firstSlot(now) >= SLOTS) {
    day = addDays(day, 1);
  }
  return day.getDay() === 0 ? addDays(day, 1) : day;
}

/** Barre « Trouver une salle » : jour, début, fin et capacité, puis la page Réserver. */
@Component({
  selector: 'app-quick-search',
  imports: [NgTemplateOutlet, RouterLink],
  templateUrl: './quick-search.html',
  styleUrl: './quick-search.css',
  host: {
    '(document:click)': 'closeOnOutsideClick($event)',
    '(document:keydown.escape)': 'menu.set(null)',
  },
})
export class QuickSearch {
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly now = input.required<Date>();

  protected readonly menu = signal<Menu>(null);
  protected readonly day = linkedSignal(() => defaultDay(this.now()));
  protected readonly start = linkedSignal(() => this.minSlot(this.day()));
  protected readonly end = linkedSignal(() => Math.min(this.start() + 2, SLOTS));
  protected readonly capacity = signal(25);

  protected readonly weekdays = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  protected readonly maxCapacity = MAX_CAPACITY;
  protected readonly step = CAPACITY_STEP;

  private readonly last = computed(() => addDays(startOfDay(this.now()), DAYS_AHEAD));

  protected readonly dayLabel = computed(() => {
    const day = this.day();
    const wd = WEEKDAYS[day.getDay()];
    return `${wd[0]}${wd.slice(1).toLowerCase()} ${String(day.getDate()).padStart(2, '0')}/${String(day.getMonth() + 1).padStart(2, '0')}`;
  });

  protected readonly monthLabel = computed(() => {
    const day = this.day();
    return `${MONTHS[day.getMonth()].toUpperCase()} ${day.getFullYear()}`;
  });

  protected readonly lastLabel = computed(() => {
    const last = this.last();
    return `JUSQU'AU ${String(last.getDate()).padStart(2, '0')}/${String(last.getMonth() + 1).padStart(2, '0')}`;
  });

  /** Cinq semaines à partir du lundi de cette semaine. */
  protected readonly calendar = computed(() => {
    const today = startOfDay(this.now());
    const monday = addDays(today, -((today.getDay() + 6) % 7));
    const selected = isoDate(this.day());
    return Array.from({ length: 35 }, (_, i) => {
      const date = addDays(monday, i);
      const sunday = date.getDay() === 0;
      const off =
        sunday ||
        date < today ||
        date > this.last() ||
        (date.getTime() === today.getTime() && firstSlot(this.now()) >= SLOTS);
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
    const min = this.minSlot(this.day());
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
      const length = end - start;
      options.push({
        slot: end,
        label: slotTime(end),
        duration: length < 2 ? '30 MIN' : `${Math.floor(length / 2)} H${length % 2 ? ' 30' : ''}`,
        percent: Math.round((length / MAX_SLOTS) * 100),
      });
    }
    return options;
  });

  protected readonly query = computed(() => ({
    date: isoDate(this.day()),
    debut: slotTime(this.start()),
    fin: slotTime(this.end()),
    capacite: this.capacity(),
  }));

  protected readonly slotTime = slotTime;

  protected toggle(menu: Exclude<Menu, null>): void {
    this.menu.update((open) => (open === menu ? null : menu));
  }

  protected pickDay(date: Date): void {
    this.day.set(date);
    this.menu.set(null);
  }

  /** Changer le début garde la durée choisie (4 h au plus, 20:00 au plus tard). */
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

  protected changeCapacity(delta: number): void {
    this.capacity.update((c) => Math.min(MAX_CAPACITY, Math.max(CAPACITY_STEP, c + delta)));
  }

  protected closeOnOutsideClick(event: MouseEvent): void {
    const target = event.target as Node | null;
    if (!target || !this.host.nativeElement.contains(target)) {
      this.menu.set(null);
    }
  }

  private minSlot(day: Date): number {
    return isoDate(day) === isoDate(this.now()) ? Math.min(firstSlot(this.now()), SLOTS - 1) : 0;
  }
}
